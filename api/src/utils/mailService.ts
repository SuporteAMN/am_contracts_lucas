import nodemailer from "nodemailer";
import { ServiceError } from "./serviceError.js";
import { captureSystemError } from "./captureSystemError.js";
import {
  ErrorSeverity,
  SystemLayer,
  SystemModule,
} from "../modules/SystemErrorLog/systemErrorLogService.js";

type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type TestMailRecord = MailMessage & {
  from: string;
};

type MailConfigurationMode = "test" | "smtp" | "fallback" | "invalid";

type MailConfigurationStatus = {
  mode: MailConfigurationMode;
  issues: string[];
};

const testInbox: TestMailRecord[] = [];

function readEnv(value: string | undefined) {
  return value?.trim() || "";
}

function isPlaceholderMailValue(value: string) {
  const normalized = value.trim().toLowerCase();

  return (
    normalized.includes("change-this-") ||
    normalized.includes("example.com") ||
    normalized.includes("example.org") ||
    normalized.includes("example.net")
  );
}

function isTruthy(value: string | undefined) {
  return readEnv(value).toLowerCase() === "true";
}

function getMailFrom() {
  return readEnv(process.env.MAIL_FROM) || "no-reply@amcontracts.local";
}

function getFrontendBaseUrl() {
  return readEnv(process.env.FRONTEND_BASE_URL) || readEnv(process.env.APP_PUBLIC_URL);
}

function buildUrlFromBase(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}

function getConfigurationStatus(): MailConfigurationStatus {
  if (process.env.NODE_ENV === "test") {
    return {
      mode: "test",
      issues: [],
    };
  }

  const host = readEnv(process.env.SMTP_HOST);
  const portRaw = readEnv(process.env.SMTP_PORT);
  const user = readEnv(process.env.SMTP_USER);
  const password = readEnv(process.env.SMTP_PASSWORD);
  const secureRaw = readEnv(process.env.SMTP_SECURE);
  const mailFrom = readEnv(process.env.MAIL_FROM);
  const frontendBaseUrl = getFrontendBaseUrl();
  const hostLooksPlaceholder = host ? isPlaceholderMailValue(host) : false;
  const userLooksPlaceholder = user ? isPlaceholderMailValue(user) : false;
  const passwordLooksPlaceholder = password
    ? isPlaceholderMailValue(password)
    : false;

  const hasAnyMailInput = Boolean(host || portRaw || user || password || secureRaw || mailFrom);

  if (!hasAnyMailInput) {
    return {
      mode: "fallback",
      issues: [],
    };
  }

  const issues: string[] = [];
  const port = Number(portRaw || "587");

  if (!host) {
    issues.push("SMTP_HOST ausente");
  } else if (hostLooksPlaceholder) {
    issues.push("SMTP_HOST com valor de exemplo");
  }

  if (Number.isNaN(port) || port <= 0) {
    issues.push("SMTP_PORT invalida");
  }

  if ((user && !password) || (!user && password)) {
    issues.push("SMTP_USER e SMTP_PASSWORD devem ser informados juntos");
  } else {
    if (userLooksPlaceholder) {
      issues.push("SMTP_USER com valor de exemplo");
    }

    if (passwordLooksPlaceholder) {
      issues.push("SMTP_PASSWORD com valor de exemplo");
    }
  }

  if (!mailFrom) {
    issues.push("MAIL_FROM ausente");
  }

  if (!frontendBaseUrl) {
    issues.push("FRONTEND_BASE_URL ausente");
  }

  if (issues.length > 0) {
    return {
      mode: "invalid",
      issues,
    };
  }

  return {
    mode: "smtp",
    issues: [],
  };
}

function assertMailConfigurationReady() {
  const status = getConfigurationStatus();

  if (status.mode === "test" || status.mode === "smtp") {
    return;
  }

  if (status.mode === "fallback") {
    throw new ServiceError("Servico de e-mail nao configurado.", {
      statusCode: 503,
      code: "MAIL_NOT_CONFIGURED",
    });
  }

  throw new ServiceError(`Configuracao de e-mail incompleta: ${status.issues.join("; ")}.`, {
    statusCode: 503,
    code: "MAIL_CONFIGURATION_INVALID",
  });
}

function createTransport() {
  if (process.env.NODE_ENV === "test") {
    return nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  assertMailConfigurationReady();

  const host = readEnv(process.env.SMTP_HOST);
  const port = Number(readEnv(process.env.SMTP_PORT) || "587");
  const user = readEnv(process.env.SMTP_USER);
  const password = readEnv(process.env.SMTP_PASSWORD);

  return nodemailer.createTransport({
    host,
    port,
    secure: isTruthy(process.env.SMTP_SECURE),
    ...(user
      ? {
          auth: {
            user,
            pass: password,
          },
        }
      : {}),
  });
}

async function sendMail(message: MailMessage) {
  const from = getMailFrom();

  if (process.env.NODE_ENV === "test") {
    testInbox.push({
      from,
      ...message,
    });
  }

  const transport = createTransport();

  try {
    await transport.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } catch (error) {
    await captureSystemError(error, {
      module: SystemModule.EMAIL,
      layer: SystemLayer.INTEGRATION,
      severity: ErrorSeverity.HIGH,
      details: {
        operation: "sendMail",
        subject: message.subject,
        recipientDomain: message.to.split("@")[1] ?? undefined,
      },
      serviceName: "mailService.sendMail",
      referenceType: "EMAIL_DELIVERY",
      referenceId: message.to,
    });

    throw new ServiceError("Falha ao enviar e-mail.", {
      statusCode: 502,
      code: "MAIL_DELIVERY_FAILED",
    });
  }
}

export const mailService = {
  getConfigurationStatus() {
    return getConfigurationStatus();
  },

  isConfigured() {
    const status = getConfigurationStatus();
    return status.mode === "test" || status.mode === "smtp";
  },

  buildPasswordResetUrl(token: string) {
    const frontendBaseUrl = getFrontendBaseUrl();

    if (!frontendBaseUrl) {
      throw new ServiceError("FRONTEND_BASE_URL ausente.", {
        statusCode: 503,
        code: "MAIL_CONFIGURATION_INVALID",
      });
    }

    return `${buildUrlFromBase(frontendBaseUrl, "/reset-password")}?token=${encodeURIComponent(token)}`;
  },

  buildLoginUrl() {
    const frontendBaseUrl = getFrontendBaseUrl();

    if (!frontendBaseUrl) {
      throw new ServiceError("FRONTEND_BASE_URL ausente.", {
        statusCode: 503,
        code: "MAIL_CONFIGURATION_INVALID",
      });
    }

    return buildUrlFromBase(frontendBaseUrl, "/login");
  },

  buildLoginUrlForManualDelivery() {
    const frontendBaseUrl = getFrontendBaseUrl();

    if (!frontendBaseUrl) {
      return undefined;
    }

    return buildUrlFromBase(frontendBaseUrl, "/login");
  },

  async sendPasswordResetEmail(recipientEmail: string, payload: { name: string; token: string }) {
    const resetUrl = this.buildPasswordResetUrl(payload.token);
    const subject = "Recuperacao de senha do AMContracts";
    const text = [
      `Ola, ${payload.name}.`,
      "",
      "Recebemos uma solicitacao para redefinir sua senha no AMContracts.",
      `Use o link abaixo para cadastrar uma nova senha: ${resetUrl}`,
      "",
      "Se voce nao solicitou esta redefinicao, ignore este e-mail.",
    ].join("\n");

    const html = [
      `<p>Ola, ${payload.name}.</p>`,
      "<p>Recebemos uma solicitacao para redefinir sua senha no AMContracts.</p>",
      `<p><a href="${resetUrl}">Clique aqui para cadastrar uma nova senha</a></p>`,
      "<p>Se voce nao solicitou esta redefinicao, ignore este e-mail.</p>",
    ].join("");

    await sendMail({
      to: recipientEmail,
      subject,
      text,
      html,
    });
  },

  async sendInitialAccessEmail(
    recipientEmail: string,
    payload: { name: string; email: string; temporaryPassword: string },
  ) {
    const loginUrl = this.buildLoginUrl();
    const subject = "Acesso inicial ao AMContracts";
    const text = [
      `Ola, ${payload.name}.`,
      "",
      "Seu acesso ao AMContracts foi criado.",
      `E-mail de acesso: ${payload.email}`,
      `Senha temporaria: ${payload.temporaryPassword}`,
      `Acesse: ${loginUrl}`,
      "",
      "No primeiro login, voce sera orientado a trocar sua senha.",
    ].join("\n");

    const html = [
      `<p>Ola, ${payload.name}.</p>`,
      "<p>Seu acesso ao AMContracts foi criado.</p>",
      `<p><strong>E-mail de acesso:</strong> ${payload.email}</p>`,
      `<p><strong>Senha temporaria:</strong> ${payload.temporaryPassword}</p>`,
      `<p><a href="${loginUrl}">Acessar o AMContracts</a></p>`,
      "<p>No primeiro login, voce sera orientado a trocar sua senha.</p>",
    ].join("");

    await sendMail({
      to: recipientEmail,
      subject,
      text,
      html,
    });
  },

  getTestInbox() {
    return [...testInbox];
  },

  clearTestInbox() {
    testInbox.length = 0;
  },
};
