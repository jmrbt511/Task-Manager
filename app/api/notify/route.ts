import { NextResponse } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: Request) {
  try {
    const { email, pendingTasks } = await request.json();

    const taskListHtml = pendingTasks
      .map((t: { title: string }) => `<li>${t.title}</li>`)
      .join("");

    const { data, error } = await resend.emails.send({
      from: "Task App <onboarding@resend.dev>",
      to: email,
      subject: `You have ${pendingTasks.length} pending task(s)`,
      html: `
        <p>You currently have <strong>${pendingTasks.length}</strong> pending task(s):</p>
        <ul>${taskListHtml}</ul>
      `,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
