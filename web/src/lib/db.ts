import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

type Row = Record<string, unknown>;
type ModelName =
  | "user"
  | "parcelMeta"
  | "document"
  | "transferMeta"
  | "fraudAlert"
  | "auditLog"
  | "chainEvent"
  | "simParcel"
  | "simTransfer";

type MemTables = Record<ModelName, Row[]>;

const MODEL_NAMES: ModelName[] = [
  "user",
  "parcelMeta",
  "document",
  "transferMeta",
  "fraudAlert",
  "auditLog",
  "chainEvent",
  "simParcel",
  "simTransfer",
];

const MEM_DB_FILE = path.join(os.tmpdir(), "bhuraksha-mem-db.json");

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  bhurakshaMemTables?: MemTables;
  bhurakshaMemAutoId?: Record<string, number>;
};

function reviveDates(tables: MemTables): MemTables {
  for (const model of MODEL_NAMES) {
    if (!Array.isArray(tables[model])) tables[model] = [];
    for (const row of tables[model]) {
      if (typeof row.createdAt === "string") {
        row.createdAt = new Date(row.createdAt);
      }
    }
  }
  return tables;
}

function getMemTables(): MemTables {
  if (!globalForPrisma.bhurakshaMemTables) {
    try {
      if (fs.existsSync(MEM_DB_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(MEM_DB_FILE, "utf8")) as {
          tables?: MemTables;
          autoId?: Record<string, number>;
        };
        if (parsed.tables) {
          globalForPrisma.bhurakshaMemTables = reviveDates(parsed.tables);
          globalForPrisma.bhurakshaMemAutoId = parsed.autoId ?? {};
          return globalForPrisma.bhurakshaMemTables;
        }
      }
    } catch {
      // ignore corrupt cache and start fresh
    }

    globalForPrisma.bhurakshaMemTables = {
      user: [],
      parcelMeta: [],
      document: [],
      transferMeta: [],
      fraudAlert: [],
      auditLog: [],
      chainEvent: [],
      simParcel: [],
      simTransfer: [],
    };
  }
  return globalForPrisma.bhurakshaMemTables;
}

function persistMemTables() {
  try {
    const payload = {
      tables: getMemTables(),
      autoId: globalForPrisma.bhurakshaMemAutoId ?? {},
    };
    fs.writeFileSync(MEM_DB_FILE, JSON.stringify(payload));
  } catch {
    // non-fatal if /tmp is unavailable
  }
}

function nextAutoInt(model: string): number {
  if (!globalForPrisma.bhurakshaMemAutoId) {
    globalForPrisma.bhurakshaMemAutoId = {};
  }
  const current = globalForPrisma.bhurakshaMemAutoId[model] ?? 0;
  const next = current + 1;
  globalForPrisma.bhurakshaMemAutoId[model] = next;
  return next;
}

function matchesWhere(row: Row, where?: Row): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === "OR" && Array.isArray(cond)) {
      if (!cond.some((branch) => matchesWhere(row, branch as Row))) return false;
      continue;
    }
    const val = row[key];
    if (cond !== null && typeof cond === "object" && "in" in cond && Array.isArray((cond as Row).in)) {
      if (!((cond as Row).in as unknown[]).includes(val)) return false;
      continue;
    }
    if (val !== cond) return false;
  }
  return true;
}

function sortRows(rows: Row[], orderBy?: Row): Row[] {
  if (!orderBy) return rows;
  const entries = Object.entries(orderBy);
  if (entries.length === 0) return rows;
  const [field, dir] = entries[0];
  const factor = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    if (av instanceof Date && bv instanceof Date) return (av.getTime() - bv.getTime()) * factor;
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
    return String(av ?? "").localeCompare(String(bv ?? "")) * factor;
  });
}

function applyDefaults(model: ModelName, data: Row): Row {
  const row: Row = { ...data };
  if (
    (model === "user" ||
      model === "document" ||
      model === "fraudAlert" ||
      model === "auditLog" ||
      model === "chainEvent") &&
    row.id === undefined
  ) {
    row.id = randomUUID();
  }
  if (model === "simTransfer" && row.id === undefined) {
    row.id = nextAutoInt(model);
  }
  if (model === "user" && row.role === undefined) row.role = "CITIZEN";
  if (model === "parcelMeta" && row.ownerWallet === undefined) row.ownerWallet = "";
  if (model === "fraudAlert" && row.resolved === undefined) row.resolved = false;
  if (model !== "simParcel" && model !== "simTransfer" && row.createdAt === undefined) {
    row.createdAt = new Date();
  }
  return row;
}

function createMemDelegate(model: ModelName) {
  const table = () => getMemTables()[model];

  return {
    async count(args?: { where?: Row }) {
      return table().filter((r) => matchesWhere(r, args?.where)).length;
    },
    async findMany(args?: { where?: Row; orderBy?: Row }) {
      const filtered = table().filter((r) => matchesWhere(r, args?.where));
      return sortRows(filtered, args?.orderBy).map((r) => ({ ...r }));
    },
    async findFirst(args?: { where?: Row; orderBy?: Row }) {
      const filtered = sortRows(
        table().filter((r) => matchesWhere(r, args?.where)),
        args?.orderBy
      );
      return filtered[0] ? { ...filtered[0] } : null;
    },
    async findUnique(args: { where: Row }) {
      const found = table().find((r) => matchesWhere(r, args.where));
      return found ? { ...found } : null;
    },
    async create(args: { data: Row }) {
      const row = applyDefaults(model, args.data);
      table().push(row);
      persistMemTables();
      return { ...row };
    },
    async update(args: { where: Row; data: Row }) {
      const idx = table().findIndex((r) => matchesWhere(r, args.where));
      if (idx === -1) throw new Error(`Record not found in ${model}`);
      table()[idx] = { ...table()[idx], ...args.data };
      persistMemTables();
      return { ...table()[idx] };
    },
    async upsert(args: { where: Row; create: Row; update: Row }) {
      const idx = table().findIndex((r) => matchesWhere(r, args.where));
      if (idx === -1) {
        const row = applyDefaults(model, args.create);
        table().push(row);
        persistMemTables();
        return { ...row };
      }
      table()[idx] = { ...table()[idx], ...args.update };
      persistMemTables();
      return { ...table()[idx] };
    },
    async deleteMany(args?: { where?: Row }) {
      const rows = table();
      if (!args?.where) {
        const count = rows.length;
        getMemTables()[model] = [];
        persistMemTables();
        return { count };
      }
      const kept = rows.filter((r) => !matchesWhere(r, args.where));
      const count = rows.length - kept.length;
      getMemTables()[model] = kept;
      persistMemTables();
      return { count };
    },
    async aggregate(args?: { _max?: Record<string, boolean> }) {
      const rows = table();
      const result: Record<string, Record<string, unknown>> = {};
      if (args?._max) {
        result._max = {};
        for (const field of Object.keys(args._max)) {
          let max: number | null = null;
          for (const r of rows) {
            const v = r[field];
            if (typeof v === "number" && (max === null || v > max)) max = v;
          }
          result._max[field] = max;
        }
      }
      return result;
    },
  };
}

function createMemoryClient(): PrismaClient {
  const client: Record<string, unknown> = {};
  for (const model of MODEL_NAMES) {
    client[model] = createMemDelegate(model);
  }
  return client as unknown as PrismaClient;
}

function shouldFallBackToMemory(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("Environment variable not found: DATABASE_URL") ||
    msg.includes("Error validating datasource") ||
    msg.includes("Can't reach database server") ||
    msg.includes("does not exist in the current database")
  );
}

function createResilientPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    return createMemoryClient();
  }

  const realPrisma =
    globalForPrisma.prisma ??
    new PrismaClient({
      log: ["error"],
    });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = realPrisma;
  }

  const mem = createMemoryClient();
  let forceMemory = false;

  const wrapper: Record<string, unknown> = {};
  for (const model of MODEL_NAMES) {
    const realDelegate = (realPrisma as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[model];
    const memDelegate = (mem as unknown as Record<string, Record<string, (...a: unknown[]) => Promise<unknown>>>)[model];
    wrapper[model] = new Proxy(
      {},
      {
        get(_target, prop: string) {
          return async (...args: unknown[]) => {
            if (forceMemory) return memDelegate[prop](...args);
            try {
              return await realDelegate[prop](...args);
            } catch (err) {
              if (shouldFallBackToMemory(err)) {
                forceMemory = true;
                return memDelegate[prop](...args);
              }
              throw err;
            }
          };
        },
      }
    );
  }

  return wrapper as unknown as PrismaClient;
}

export const prisma: PrismaClient = createResilientPrisma();
