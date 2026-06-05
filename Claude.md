# Tuition Billing & Attendance Tracker Webapp Prompt

Build an interactive HTML/CSS/JavaScript webapp for tracking tuition classes, student attendance, and billing. The app should minimize data entry, auto-calculate everything, and use **Supabase** for cloud data storage so both tutors can access it from any device.

## Authentication & Data Storage

- **Supabase Auth**: Simple email/password sign-up and login
- Both tutors sign up with their own accounts
- Create a "workspace" or shared organization they both join (or auto-share via unique code)
- All data syncs to **Supabase PostgreSQL database** in real-time
- Access from any device (phone, tablet, laptop)

## Core Features

### 1. Class Management

- Add/edit multiple classes (name, day, time, hourly rate or lesson rate)
- Quick toggle to show/hide archived classes
- Each class has its own student roster
- Track which tutor teaches which class (or both)

### 2. Student Enrollment

- Add students to classes
- Track payment type per student: "Per Lesson" or "Per Month"
- Quick add form with minimal fields

### 3. Student Running Account (Ledger)

- Each student has a personal account showing complete transaction history
- Ledger entries include:
  - **Date**
  - **Description** (e.g., "Lesson - 5 Nov", "Payment received", "Adjustment")
  - **Debit** (amount owed/charged)
  - **Credit** (payment received)
  - **Running Balance** (auto-calculated)
- Click on any student to view their full account history
- Shows current balance owed at a glance
- Entries auto-generate when:
  - Attendance is marked (charges the lesson fee)
  - Payments are logged (credits the account)
  - Manual adjustments are made
- Export individual student statements (PDF or CSV)

### 4. Attendance Tracking

- Calendar or simple date picker for each class
- Mark students present/absent for each lesson in one view
- When attendance is marked, auto-adds debit entry to student's running account
- Auto-calculate lessons attended at month-end
- Show attendance count and payment status at a glance

### 5. Billing & Payments

- Auto-calculate what each student owes based on:
  - Lessons attended × lesson rate (for "Per Lesson" students)
  - Fixed monthly amount (for "Per Month" students)
- Log payments received (date + amount), with comments
  - Payment automatically creates **credit entry** in student's running account
- Show balance owed vs. paid for each student
- Mark invoices as settled
- Payment receipts can be generated/printed

### 6. Monthly Settlement

- Summary view showing:
  - Total revenue per class
  - Total revenue overall
  - Payment received vs. outstanding
  - List of students with outstanding balances
- **Split calculator**: Auto-calculate 50/50 split or custom split ratio between the two tutors
- Show each tutor's earnings (paid + pending)
- Export summary (CSV or printable)

### 7. Minimal Input Design

- **Bulk attendance**: Mark entire class as present, then toggle absent students
- **Preload common amounts**: Show predicted amounts owed
- **One-click payment logging**: Quick buttons for common amounts (e.g., "Full Payment", "Half Payment")
- **Drag-and-drop or checkboxes** for quick status updates
- **Default values**: Save class/student defaults and reuse

## Nice-to-Have

- Colour-code students by payment status (green=paid, red=outstanding)
- Charts showing monthly revenue trends
- Reminders for unpaid balances
- Dark mode toggle
- Notification when both tutors sync data
- Print student account statements

## Technical Requirements

- **Frontend**: HTML/CSS/JavaScript (React or vanilla JS)
- **Backend**: Supabase (PostgreSQL + Auth)
- **Database tables**: Users, Workspaces, Classes, Students, Attendance, Payments, StudentLedger (transaction history)
- **Real-time sync**: Supabase Realtime so both tutors see updates instantly
- **Mobile-friendly**: Works on phones, tablets, desktops
- **No additional backend needed** — Supabase handles everything

## Constraints

- Fast & responsive (minimal clicks to log data)
- Both tutors log in independently but share the same workspace data
- Secure: Users can only see their own workspace's data
- Running account updates instantly when attendance or payments are logged
