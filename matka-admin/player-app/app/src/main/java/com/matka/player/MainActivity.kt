package com.matka.player

import android.app.Application
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST

data class ApiResponse<T>(
  val success: Boolean,
  val message: String?,
  val data: T?
)

data class AuthUser(
  val id: String,
  val name: String,
  val mobile: String,
  val role: String
)

data class AuthPayload(
  val token: String,
  val user: AuthUser
)

data class Game(
  val id: String,
  val name: String,
  val marketType: String,
  val openTime: String,
  val closeTime: String,
  val minBet: Double,
  val maxBet: Double
)

data class WalletSummary(
  val balance: Double,
  val holdBalance: Double,
  val availableBalance: Double
)

data class BetItem(
  val id: String,
  val type: String,
  val number: String,
  val amount: Double,
  val status: String
)

data class BetListResponse(
  val items: List<BetItem>
)

interface PlayerApi {
  @POST("auth/register")
  suspend fun register(@Body body: Map<String, Any>): Response<ApiResponse<AuthPayload>>

  @POST("auth/login")
  suspend fun login(@Body body: Map<String, Any>): Response<ApiResponse<AuthPayload>>

  @GET("games")
  suspend fun games(): Response<ApiResponse<List<Game>>>

  @GET("wallet/summary")
  suspend fun walletSummary(@Header("Authorization") authHeader: String): Response<ApiResponse<WalletSummary>>

  @GET("bets/my")
  suspend fun myBets(@Header("Authorization") authHeader: String): Response<ApiResponse<BetListResponse>>

  @POST("bets/place")
  suspend fun placeBet(
    @Header("Authorization") authHeader: String,
    @Body body: Map<String, Any>
  ): Response<ApiResponse<Map<String, Any>>>

  @POST("wallet/deposit-request")
  suspend fun depositRequest(
    @Header("Authorization") authHeader: String,
    @Body body: Map<String, Any>
  ): Response<ApiResponse<Map<String, Any>>>

  @POST("wallet/withdraw-request")
  suspend fun withdrawRequest(
    @Header("Authorization") authHeader: String,
    @Body body: Map<String, Any>
  ): Response<ApiResponse<Map<String, Any>>>
}

class AppViewModel(application: Application) : AndroidViewModel(application) {
  private val prefs = application.getSharedPreferences("matka_player_prefs", 0)
  private val api: PlayerApi = Retrofit.Builder()
    .baseUrl(BuildConfig.API_BASE_URL)
    .addConverterFactory(GsonConverterFactory.create())
    .build()
    .create(PlayerApi::class.java)

  var token by mutableStateOf(prefs.getString("token", null))
  var loading by mutableStateOf(false)
  var infoMessage by mutableStateOf("")

  var authModeRegister by mutableStateOf(false)
  var name by mutableStateOf("")
  var mobile by mutableStateOf("")
  var password by mutableStateOf("")

  var wallet by mutableStateOf<WalletSummary?>(null)
  val games = mutableStateListOf<Game>()
  val myBets = mutableStateListOf<BetItem>()

  var selectedGameId by mutableStateOf("")
  var betType by mutableStateOf("JODI")
  var betNumber by mutableStateOf("")
  var betAmount by mutableStateOf("")
  var depositAmount by mutableStateOf("")
  var withdrawAmount by mutableStateOf("")

  fun logout() {
    token = null
    prefs.edit().remove("token").apply()
    wallet = null
    games.clear()
    myBets.clear()
    infoMessage = "Logged out."
  }

  fun auth() {
    if (mobile.length != 10 || password.length < 8) {
      infoMessage = "Enter valid mobile and password."
      return
    }
    loading = true
    viewModelScope.launch(Dispatchers.IO) {
      try {
        val response = if (authModeRegister) {
          api.register(
            mapOf(
              "name" to (if (name.isBlank()) "Player" else name),
              "mobile" to mobile,
              "password" to password
            )
          )
        } else {
          api.login(mapOf("mobile" to mobile, "password" to password))
        }

        val body = response.body()
        if (response.isSuccessful && body?.data?.token != null) {
          token = body.data.token
          prefs.edit().putString("token", token).apply()
          infoMessage = body.message ?: "Authenticated."
          fetchDashboard()
        } else {
          infoMessage = body?.message ?: "Authentication failed."
        }
      } catch (e: Exception) {
        infoMessage = "Network error: ${e.message}"
      } finally {
        loading = false
      }
    }
  }

  fun fetchDashboard() {
    val auth = token ?: return
    loading = true
    viewModelScope.launch(Dispatchers.IO) {
      try {
        val gamesResponse = api.games().body()
        val walletResponse = api.walletSummary("Bearer $auth").body()
        val betsResponse = api.myBets("Bearer $auth").body()

        games.clear()
        games.addAll(gamesResponse?.data ?: emptyList())
        wallet = walletResponse?.data
        myBets.clear()
        myBets.addAll(betsResponse?.data?.items ?: emptyList())

        if (selectedGameId.isBlank() && games.isNotEmpty()) {
          selectedGameId = games.first().id
        }
      } catch (e: Exception) {
        infoMessage = "Failed to load dashboard: ${e.message}"
      } finally {
        loading = false
      }
    }
  }

  fun placeBet() {
    val auth = token ?: return
    val amount = betAmount.toDoubleOrNull()
    if (selectedGameId.isBlank() || amount == null || amount <= 0 || betNumber.isBlank()) {
      infoMessage = "Enter valid bet details."
      return
    }

    loading = true
    viewModelScope.launch(Dispatchers.IO) {
      try {
        val response = api.placeBet(
          "Bearer $auth",
          mapOf(
            "gameId" to selectedGameId,
            "betType" to betType,
            "number" to betNumber,
            "amount" to amount
          )
        ).body()
        infoMessage = response?.message ?: "Unable to place bet."
        fetchDashboard()
      } catch (e: Exception) {
        infoMessage = "Bet failed: ${e.message}"
        loading = false
      }
    }
  }

  fun requestDeposit() {
    val auth = token ?: return
    val amount = depositAmount.toDoubleOrNull()
    if (amount == null || amount <= 0) {
      infoMessage = "Enter valid deposit amount."
      return
    }

    loading = true
    viewModelScope.launch(Dispatchers.IO) {
      try {
        val response = api.depositRequest(
          "Bearer $auth",
          mapOf("amount" to amount, "reference" to "APP-DEPOSIT")
        ).body()
        infoMessage = response?.message ?: "Deposit request failed."
      } catch (e: Exception) {
        infoMessage = "Deposit request failed: ${e.message}"
      } finally {
        loading = false
      }
    }
  }

  fun requestWithdraw() {
    val auth = token ?: return
    val amount = withdrawAmount.toDoubleOrNull()
    if (amount == null || amount <= 0) {
      infoMessage = "Enter valid withdrawal amount."
      return
    }

    loading = true
    viewModelScope.launch(Dispatchers.IO) {
      try {
        val response = api.withdrawRequest(
          "Bearer $auth",
          mapOf("amount" to amount, "reference" to "APP-WITHDRAW")
        ).body()
        infoMessage = response?.message ?: "Withdrawal request failed."
        fetchDashboard()
      } catch (e: Exception) {
        infoMessage = "Withdrawal request failed: ${e.message}"
        loading = false
      }
    }
  }
}

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    val viewModel = ViewModelProvider(
      this,
      ViewModelProvider.AndroidViewModelFactory.getInstance(application)
    )[AppViewModel::class.java]

    setContent {
      MaterialTheme {
        Surface(modifier = Modifier.fillMaxSize()) {
          AppScreen(viewModel)
        }
      }
    }
  }
}

@Composable
fun AppScreen(vm: AppViewModel) {
  if (vm.token == null) {
    AuthScreen(vm)
  } else {
    HomeScreen(vm)
  }
}

@Composable
fun AuthScreen(vm: AppViewModel) {
  Column(
    modifier = Modifier
      .fillMaxSize()
      .padding(16.dp),
    verticalArrangement = Arrangement.Center
  ) {
    Text("Matka Player", style = MaterialTheme.typography.headlineMedium)
    Spacer(Modifier.height(8.dp))
    Text(if (vm.authModeRegister) "Create Account" else "Login")
    Spacer(Modifier.height(12.dp))

    if (vm.authModeRegister) {
      OutlinedTextField(
        value = vm.name,
        onValueChange = { vm.name = it },
        modifier = Modifier.fillMaxWidth(),
        label = { Text("Name") }
      )
      Spacer(Modifier.height(8.dp))
    }

    OutlinedTextField(
      value = vm.mobile,
      onValueChange = { vm.mobile = it.take(10).filter { c -> c.isDigit() } },
      modifier = Modifier.fillMaxWidth(),
      label = { Text("Mobile (10 digits)") },
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone)
    )
    Spacer(Modifier.height(8.dp))
    OutlinedTextField(
      value = vm.password,
      onValueChange = { vm.password = it },
      modifier = Modifier.fillMaxWidth(),
      label = { Text("Password") }
    )
    Spacer(Modifier.height(12.dp))

    Button(
      onClick = { vm.auth() },
      modifier = Modifier.fillMaxWidth(),
      enabled = !vm.loading
    ) {
      Text(if (vm.authModeRegister) "Register" else "Login")
    }

    Spacer(Modifier.height(8.dp))
    Button(
      onClick = { vm.authModeRegister = !vm.authModeRegister },
      modifier = Modifier.fillMaxWidth()
    ) {
      Text(if (vm.authModeRegister) "Already have account? Login" else "New user? Register")
    }

    Spacer(Modifier.height(12.dp))
    if (vm.loading) {
      CircularProgressIndicator()
    }
    if (vm.infoMessage.isNotBlank()) {
      Spacer(Modifier.height(8.dp))
      Text(vm.infoMessage)
    }
  }
}

@Composable
fun HomeScreen(vm: AppViewModel) {
  if (vm.games.isEmpty() && !vm.loading) {
    vm.fetchDashboard()
  }

  LazyColumn(
    modifier = Modifier
      .fillMaxSize()
      .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp)
  ) {
    item {
      Text("Player Dashboard", style = MaterialTheme.typography.headlineSmall)
      Text("API: ${BuildConfig.API_BASE_URL}")
      if (vm.infoMessage.isNotBlank()) {
        Spacer(Modifier.height(4.dp))
        Text(vm.infoMessage)
      }
    }

    item {
      Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
          Text("Wallet")
          Text("Balance: ${vm.wallet?.balance ?: 0.0}")
          Text("Hold: ${vm.wallet?.holdBalance ?: 0.0}")
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { vm.fetchDashboard() }) { Text("Refresh") }
            Button(onClick = { vm.logout() }) { Text("Logout") }
          }
        }
      }
    }

    item {
      Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Place Bet")
          OutlinedTextField(
            value = vm.selectedGameId,
            onValueChange = { vm.selectedGameId = it },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Game ID (from list below)") }
          )
          OutlinedTextField(
            value = vm.betType,
            onValueChange = { vm.betType = it.uppercase() },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Bet Type: SINGLE/JODI/PANNA") }
          )
          OutlinedTextField(
            value = vm.betNumber,
            onValueChange = { vm.betNumber = it.filter { c -> c.isDigit() } },
            modifier = Modifier.fillMaxWidth(),
            label = { Text("Number") }
          )
          OutlinedTextField(
            value = vm.betAmount,
            onValueChange = { vm.betAmount = it },
            modifier = Modifier.fillMaxWidth(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            label = { Text("Amount") }
          )
          Button(onClick = { vm.placeBet() }, enabled = !vm.loading) {
            Text("Place Bet")
          }
        }
      }
    }

    item {
      Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Deposit / Withdraw")
          OutlinedTextField(
            value = vm.depositAmount,
            onValueChange = { vm.depositAmount = it },
            modifier = Modifier.fillMaxWidth(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            label = { Text("Deposit Amount") }
          )
          Button(onClick = { vm.requestDeposit() }, enabled = !vm.loading) {
            Text("Request Deposit")
          }
          OutlinedTextField(
            value = vm.withdrawAmount,
            onValueChange = { vm.withdrawAmount = it },
            modifier = Modifier.fillMaxWidth(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            label = { Text("Withdraw Amount") }
          )
          Button(onClick = { vm.requestWithdraw() }, enabled = !vm.loading) {
            Text("Request Withdraw")
          }
        }
      }
    }

    item {
      Text("Available Games", style = MaterialTheme.typography.titleMedium)
    }
    items(vm.games) { game ->
      Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
          Text("${game.name} (${game.marketType})")
          Text("ID: ${game.id}")
          Text("Time: ${game.openTime} - ${game.closeTime}")
          Text("Min: ${game.minBet} | Max: ${game.maxBet}")
        }
      }
    }

    item {
      Text("My Bets", style = MaterialTheme.typography.titleMedium)
    }
    items(vm.myBets) { bet ->
      Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
          Text("Bet ${bet.id}")
          Text("${bet.type} ${bet.number} | Amount ${bet.amount}")
          Text("Status: ${bet.status}")
        }
      }
    }

    item {
      if (vm.loading) {
        CircularProgressIndicator()
      }
    }
  }
}
