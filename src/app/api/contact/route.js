// app/api/contact/route.js
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import {
  formsDisabledResponse,
  escapeHtml,
  oneLine,
  getClientIp,
  rateLimit,
  verifyTurnstile,
} from '@/lib/formSecurity';

// Server-side validation (the browser checks alone are not enough)
const contactSchema = z
  .object({
    name: z.string().trim().min(2).max(50),
    email: z.string().trim().email().max(100),
    subject: z.string().trim().min(5).max(100),
    message: z.string().trim().min(10).max(1000),
    contactMethod: z.enum(['email', 'phone', 'whatsapp']),
    phone: z.string().trim().optional().default(''),
    website: z.string().optional().default(''), 
    turnstileToken: z.string().min(1),
  })
  .refine(
    (d) =>
      d.contactMethod === 'email' || /^\+[1-9]\d{1,14}$/.test(d.phone),
    { message: 'Valid phone number required', path: ['phone'] }
  );

// Created once and reused. No "rejectUnauthorized: false" and no verify() per request.
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function POST(request) {
  // 1. Kill switch
  const blocked = formsDisabledResponse();
  if (blocked) return blocked;

  try {
    const ip = getClientIp(request);

    // 2. Rate limit per IP: 3 submissions per hour
    if (!rateLimit(`contact:ip:${ip}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
    }

    const body = await request.json();

    // 3. Honeypot: bots fill the hidden field, people never see it.
    //    Pretend it worked so the bot does not adapt.
    if (body?.website) {
      return NextResponse.json({ success: true });
    }

    // 4. Human check
    const human = await verifyTurnstile(body?.turnstileToken, ip);
    if (!human) {
      return NextResponse.json({ error: 'Verification failed. Please try again.' }, { status: 400 });
    }

    // 5. Validate
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please check your details and try again.' }, { status: 400 });
    }
    const { name, email, subject, message, contactMethod, phone } = parsed.data;

    // 6. Limit per email address too: 2 per day
    if (!rateLimit(`contact:email:${email.toLowerCase()}`, 2, 24 * 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
    }

    // 7. Send ONLY to your own inbox. No confirmation email to the visitor.
    await transporter.sendMail({
      from: `"Website Contact Form" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      replyTo: email,
      subject: `Contact Form: ${oneLine(subject)}`,
      text: [
        'New Contact Form Submission',
        '',
        `Name: ${oneLine(name)}`,
        `Email: ${email}`,
        phone ? `Phone: ${phone}` : null,
        `Contact Method: ${contactMethod}`,
        `Subject: ${oneLine(subject)}`,
        '',
        'Message:',
        message,
      ]
        .filter((line) => line !== null)
        .join('\n'),
      html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
  <h2>New Contact Form Submission</h2>
  <p><strong>Name:</strong> ${escapeHtml(name)}</p>
  <p><strong>Email:</strong> ${escapeHtml(email)}</p>
  ${phone ? `<p><strong>Phone:</strong> ${escapeHtml(phone)}</p>` : ''}
  <p><strong>Preferred contact:</strong> ${escapeHtml(contactMethod)}</p>
  <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
  <p style="background:#f3f4f6;padding:15px;border-radius:6px;white-space:pre-wrap;">${escapeHtml(message)}</p>
</div>`,
    });

    return NextResponse.json({ success: true, message: 'Your message has been sent.' });
  } catch (error) {
    // Log only the message. Never log the form body or full error objects.
    console.error('Contact form error:', error?.message);
    return NextResponse.json({ error: 'Failed to send message. Please try again.' }, { status: 500 });
  }
}
