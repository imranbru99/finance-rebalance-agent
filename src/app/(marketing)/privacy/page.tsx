import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">Privacy</h1>
      <div className="mt-4 space-y-4 text-muted">
        <p>
          Basis Desk stores the account you create, the worksheet you type, proposal records, notifications, and an audit line for changes. The database is a SQLite file on the machine running the app. There is no brokerage credential and no market-data token because those connections do not exist.
        </p>
        <p>
          Passwords are hashed with bcrypt. The session is an httpOnly cookie signed with jose. Staff and administrators can see worksheets because that is their job on this desk. A household user sees their own worksheet.
        </p>
        <p>
          Contact messages include the name, email, company, topic, and note you submit. You can ask for a message to be removed by writing to the support address published on the site.
        </p>
        <p>
          Uploaded files are limited to PNG, JPEG, WEBP, PDF, and plain text, and to 2 MB. They are stored under the app’s uploads folder and listed in the admin file screen.
        </p>
      </div>
    </div>
  );
}
