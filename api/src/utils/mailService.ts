import nodemailer from "nodemailer";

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

function isTruthy(value: string | undefined) {
  return readEnv(value).toLowerCase() === "true";
}

function getMailFrom() {
  return readEnv(process.env.MAIL_FROM) || "no-reply@amcontracts.local";
}

function getFrontendBaseUrl() {
  return (
    readEnv(process.env.FRONTEND_BASE_URL) ||
    readEnv(process.env.APP_PUBLIC_URL) ||
    "http://localhost:5173"
  );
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
  }

  if (Number.isNaN(port) || port <= 0) {
    issues.push("SMTP_PORT invalida");
  }

  if ((user && !password) || (!user && password)) {
    issues.push("SMTP_USER e SMTP_PASSWORD devem ser informados juntos");
  }

  if (!mailFrom) {
    issues.push("MAIL_FROM ausente");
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
    throw new Error("Servico de e-mail nao configurado.");
  }

  throw new Error(`Configuracao de e-mail incompleta: ${status.issues.join("; ")}.`);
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

  await transport.sendMail({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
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
    return `${getFrontendBaseUrl().replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  },

  buildLoginUrl() {
    return `${getFrontendBaseUrl().replace(/\/$/, "")}/login`;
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
