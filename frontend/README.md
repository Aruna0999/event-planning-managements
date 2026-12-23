# Event Planning & Management System

React + Vite app. It runs on its own: all data is stored in your browser (localStorage), so no backend is needed.

## Run (Windows / Mac / Linux)
```
npm install
npm run dev
```
Open the URL Vite prints (usually http://localhost:5173).

## Register -> Login -> Logout flow
1. **Admin tab -> Create account**: enter your name, email, password, then Register.
2. You are returned to Sign in (email pre-filled). Sign in with your own account -> Dashboard -> Logout.
3. **User tab -> Create account**: register your user account, then Sign in with it -> Logout.
Registering never signs you in automatically; you always log in as a separate step.

## Razorpay payments (booking)
Booking a paid event opens Razorpay Checkout. The test Key ID is already set in `.env` and `src/razorpay.js`, so it works out of the box. To use another key, change `VITE_RAZORPAY_KEY_ID` in `.env` and restart `npm run dev`. Use Test mode keys from the Razorpay dashboard (Account & Settings -> API Keys). Every booking goes through Razorpay - there is no direct booking. Events must have a ticket price above 0. The booking is created only after Razorpay confirms payment, and the Payment ID is saved with it.

The app always opens on the login page first.

## Pages
| Page | Who | Path |
|---|---|---|
| Login (User / Admin tabs, register) | everyone | /login |
| Dashboard | admin + user | /dashboard |
| Events (6 sample events; book tickets / manage) | admin + user | /events |
| Event create & edit (Save, pick or upload an image) | admin | /events/new, /events/:id/edit |
| Bookings (all / my bookings, cancel) | admin + user | /bookings |
| Tasks (add, edit, save, delete, filter, progress) | admin | /tasks |
| Overview (revenue, tickets, task charts, reset sample data) | admin | /overview |
| Logout | everyone | /logout |
