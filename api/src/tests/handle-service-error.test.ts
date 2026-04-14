import test from "node:test";
import assert from "node:assert/strict";
import { handleServiceError } from "../utils/handleServiceError.js";
import { ServiceError } from "../utils/serviceError.js";

test("handleServiceError preserves the message for known mapped errors", () => {
  const result = handleServiceError(
    new Error("Serviço de e-mail não configurado."),
    {
      "Serviço de e-mail não configurado.": 503,
    },
    500,
  );

  assert.equal(result.statusCode, 503);
  assert.equal(result.body.message, "Serviço de e-mail não configurado.");
});

test("handleServiceError still masks unexpected server errors", () => {
  const result = handleServiceError(
    new Error("Falha interna inesperada."),
    {},
    500,
  );

  assert.equal(result.statusCode, 500);
  assert.equal(result.body.message, "Internal server error");
});

test("handleServiceError preserves typed service errors without string mapping", () => {
  const result = handleServiceError(
    new ServiceError("Falha ao enviar o e-mail de credenciais.", {
      statusCode: 502,
      code: "INITIAL_ACCESS_DELIVERY_FAILED",
    }),
    {},
    500,
  );

  assert.equal(result.statusCode, 502);
  assert.equal(result.body.message, "Falha ao enviar o e-mail de credenciais.");
});
