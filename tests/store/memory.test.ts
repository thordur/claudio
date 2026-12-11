import { MemoryStore } from "@/src/store/memory";
import { contractSeed, runStoreContract } from "./contract";

runStoreContract("memory", async () =>
  new MemoryStore({ users: [{ id: "u1", name: "Anna", token: "t-anna", pace: 1 }], ...contractSeed }),
);
