require("dotenv/config");
const path = require("node:path");
const bcrypt = require("bcrypt");
const { PrismaClient, Role, GameStatus } = require("@prisma/client");
const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");

function resolveSqlitePath(databaseUrl) {
  if (!databaseUrl || !databaseUrl.startsWith("file:")) {
    throw new Error("DATABASE_URL must be a SQLite file URL, for example file:./dev.db");
  }
  return path.resolve(process.cwd(), databaseUrl.replace("file:", ""));
}

const adapter = new PrismaBetterSqlite3({
  url: resolveSqlitePath(process.env.DATABASE_URL)
});

const prisma = new PrismaClient({ adapter });

const adminMobile = process.env.SEED_ADMIN_MOBILE || "9999999999";
const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123";
const adminName = process.env.SEED_ADMIN_NAME || "Super Admin";

async function main() {
  const passwordHash = await bcrypt.hash(adminPassword, Number(process.env.BCRYPT_ROUNDS || 10));

  const admin = await prisma.user.upsert({
    where: { mobile: adminMobile },
    update: { name: adminName, role: Role.SUPER_ADMIN, passwordHash },
    create: {
      name: adminName,
      mobile: adminMobile,
      passwordHash,
      role: Role.SUPER_ADMIN,
      wallet: {
        create: {
          balance: 0,
          holdBalance: 0
        }
      }
    }
  });

  const defaultGames = [
    { name: "Kalyan", marketType: "Main", openTime: "09:30", closeTime: "11:30", minBet: 10, maxBet: 5000 },
    { name: "Milan Day", marketType: "Day", openTime: "11:00", closeTime: "13:00", minBet: 10, maxBet: 5000 },
    { name: "Main Mumbai", marketType: "Night", openTime: "18:00", closeTime: "20:00", minBet: 20, maxBet: 10000 },
    { name: "Kalyan Night", marketType: "Night", openTime: "20:30", closeTime: "22:30", minBet: 10, maxBet: 5000 }
  ];

  for (const game of defaultGames) {
    await prisma.game.upsert({
      where: { name: game.name },
      update: {
        marketType: game.marketType,
        openTime: game.openTime,
        closeTime: game.closeTime,
        minBet: game.minBet,
        maxBet: game.maxBet,
        status: GameStatus.OPEN
      },
      create: {
        ...game,
        status: GameStatus.OPEN
      }
    });
  }

  console.log("Seed completed.");
  console.log("Admin login:");
  console.log(`mobile: ${admin.mobile}`);
  console.log(`password: ${adminPassword}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
