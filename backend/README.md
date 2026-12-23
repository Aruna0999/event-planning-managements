# Event Planning Management System

A Flask + SQLite web application for managing events, customers, bookings, and vendors.

## Features
- Dashboard with event, customer, booking, and vendor totals
- Create and view events with type, date, venue, budget, status, and description
- Customer directory
- Vendor directory
- Event booking register with guest count, amount, and booking status
- Responsive web interface
- SQLite database is created automatically on first run

## Requirements
- Python 3.9+
- pip

## Run on Windows
1. Extract `event_planning_management_system.zip`.
2. Open Command Prompt in the extracted project folder.
3. Create and activate a virtual environment (optional):
   ```
   python -m venv venv
   venv\\Scripts\\activate
   ```
4. Install packages:
   ```
   pip install -r requirements.txt
   ```
5. Start the application:
   ```
   python app.py
   ```
6. Open http://127.0.0.1:5000 in your browser.

The database file `events.db` is generated automatically in the project folder.

## Note
This is a newly created Event Planning Management System based on the requested project topic. It does not reuse the original e-commerce database or payment credentials.
