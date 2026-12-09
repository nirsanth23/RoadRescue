import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "./env";

describe("parsePublicEnv", () => {
  it("applies safe defaults when optional public env values are empty", () => {
    const parsed = parsePublicEnv({});

    expect(parsed).toEqual({
      VITE_API_BASE_URL: "",
      VITE_KEYCLOAK_URL: "http://localhost:8081",
      VITE_KEYCLOAK_REALM: "roadrescue",
      VITE_KEYCLOAK_CLIENT_ID: "roadrescue-web",
    });
  });

  it("rejects an invalid Keycloak URL", () => {
    expect(() =>
      parsePublicEnv({
        VITE_KEYCLOAK_URL: "not-a-valid-url",
      }),
    ).toThrow();
  });
});
