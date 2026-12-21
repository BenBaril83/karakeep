import { beforeEach, describe, expect, test } from "vitest";

import type { CustomTestContext } from "../testUtils";
import { defaultBeforeEach } from "../testUtils";

beforeEach<CustomTestContext>(defaultBeforeEach(true));

const newCookie = {
  domain: "tiktok.com",
  type: "cookie" as const,
  name: "sessionid",
  value: "secret",
};

describe("Domain credentials routes", () => {
  test<CustomTestContext>("create and list never return the value", async ({
    apiCallers,
  }) => {
    const api = apiCallers[0].domainCredentials;
    const created = await api.create(newCookie);
    expect(created).not.toHaveProperty("value");

    const { credentials } = await api.list();
    expect(credentials).toHaveLength(1);
    expect(credentials[0]).toMatchObject({
      domain: "tiktok.com",
      type: "cookie",
      name: "sessionid",
    });
    expect(credentials[0]).not.toHaveProperty("value");
  });

  test<CustomTestContext>("rejects invalid input", async ({ apiCallers }) => {
    const api = apiCallers[0].domainCredentials;
    await expect(
      api.create({ ...newCookie, domain: "localhost" }),
    ).rejects.toThrow();
    await expect(
      api.create({ ...newCookie, type: "header", name: "Bad Name" }),
    ).rejects.toThrow();
    await expect(
      api.create({ ...newCookie, value: "a\r\nInjected: 1" }),
    ).rejects.toThrow();
  });

  test<CustomTestContext>("update and delete", async ({ apiCallers }) => {
    const api = apiCallers[0].domainCredentials;
    const created = await api.create(newCookie);
    const updated = await api.update({ id: created.id, name: "other" });
    expect(updated.name).toEqual("other");

    await api.delete({ id: created.id });
    expect((await api.list()).credentials).toHaveLength(0);
  });

  test<CustomTestContext>("users can't see or change each other's entries", async ({
    apiCallers,
  }) => {
    const created = await apiCallers[0].domainCredentials.create(newCookie);
    const other = apiCallers[1].domainCredentials;

    expect((await other.list()).credentials).toHaveLength(0);
    await expect(other.update({ id: created.id, name: "x" })).rejects.toThrow();
    await expect(other.delete({ id: created.id })).rejects.toThrow();
    expect(
      (await apiCallers[0].domainCredentials.list()).credentials,
    ).toHaveLength(1);
  });
});
