import { vi } from "vitest";
// "server-only" lança erro fora do React Server; nos testes de unidade ele é neutro.
vi.mock("server-only", () => ({}));
