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

const testInbox: TestMailRecord[] = [];

function isTruthy(value: string | undefined) {
  return value?.trim().toLowerCase() === "true";
}

function getMailFrom() {
  return process.env.MAIL_FROM?.trim() || "no-reply@amcontracts.local";
}

function getFrontendBaseUrl() {
  return (
    process.env.FRONTEND_BASE_URL?.trim() ||
    process.env.APP_PUBLIC_URL?.trim() ||
    "http://localhost:5173"
  );
}

function hasSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT ?? "587");

  return Boolean(host) && !Number.isNaN(port);
}

function createTransport() {
  if (process.env.NODE_ENV === "test") {
    return nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  if (!hasSmtpConfig()) {
    throw new Error("Serviço de e-mail não configurado.");
  }

  const host = process.env.SMTP_HOST?.trim() as string;
  const port = Number(process.env.SMTP_PORT ?? "587");

  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.trim();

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
  isConfigured() {
    return process.env.NODE_ENV === "test" || hasSmtpConfig();
  },

  buildPasswordResetUrl(token: string) {
    return `${getFrontendBaseUrl().replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  },

  async sendPasswordResetEmail(recipientEmail: string, payload: { name: string; token: string }) {
    const resetUrl = this.buildPasswordResetUrl(payload.token);
    const subject = "Recuperação de senha do AMContracts";
    const text = [
      `Olá, ${payload.name}.`,
      "",
      "Recebemos uma solicitação para redefinir sua senha no AMContracts.",
      `Use o link abaixo para cadastrar uma nova senha: ${resetUrl}`,
      "",
      "Se você não solicitou esta redefinição, ignore este e-mail.",
    ].join("\n");

    const html = [
      `<p>Olá, ${payload.name}.</p>`,
      "<p>Recebemos uma solicitação para redefinir sua senha no AMContracts.</p>",
      `<p><a href="${resetUrl}">Clique aqui para cadastrar uma nova senha</a></p>`,
      "<p>Se você não solicitou esta redefinição, ignore este e-mail.</p>",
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
