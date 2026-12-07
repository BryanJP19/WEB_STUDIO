import { env } from '../../config/env.js';

/**
 * Canales desacoplados. Cada uno expone send() y devuelve { status: 'sent' | 'simulated' }.
 * En modo mock solo se registran (consola + tabla notifications).
 */
export const whatsapp = {
  async send(to, body) {
    if (env.WHATSAPP_PROVIDER === 'mock') {
      if (!env.isTest) console.log(`[whatsapp:mock] → ${to}\n${body}\n`);
      return { status: 'simulated' };
    }
    if (env.WHATSAPP_PROVIDER === 'twilio') {
      const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ From: `whatsapp:${env.TWILIO_WHATSAPP_FROM}`, To: `whatsapp:${to}`, Body: body }),
      });
      if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return { status: 'sent' };
    }
    throw new Error(`WHATSAPP_PROVIDER no soportado: ${env.WHATSAPP_PROVIDER}`);
  },
};

let transport = null;
export const email = {
  async send(to, subject, text) {
    if (env.EMAIL_PROVIDER === 'mock') {
      if (!env.isTest) console.log(`[email:mock] → ${to} · ${subject}\n${text}\n`);
      return { status: 'simulated' };
    }
    if (env.EMAIL_PROVIDER === 'smtp') {
      if (!transport) {
        const { default: nodemailer } = await import('nodemailer');
        transport = nodemailer.createTransport({
          host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465,
          auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
        });
      }
      await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text });
      return { status: 'sent' };
    }
    throw new Error(`EMAIL_PROVIDER no soportado: ${env.EMAIL_PROVIDER}`);
  },
};
