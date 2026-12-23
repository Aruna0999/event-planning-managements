import os
import re
from io import BytesIO
from datetime import datetime, timedelta, date
from functools import wraps

from flask import Flask, request, jsonify, session, url_for, make_response
from flask_cors import CORS
from flask_session import Session
from flask_bcrypt import Bcrypt
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
import mysql.connector
from mysql.connector import Error
import razorpay

from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4

from otp import genotp
from cmail import send_mail
from stoken import endata, dndata

load_dotenv()

BASE = os.path.dirname(os.path.abspath(__file__))
UPLOAD_FOLDER = os.path.join(BASE, "static", "uploads")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "jfif", "webp"}
EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")

RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "rzp_test_U576tXlmdvMcg8")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "1iqpfZ0UU9y5aWSPfG5OZQLx")
razorpay_client = razorpay.Client(auth=("rzp_test_U576tXlmdvMcg8", "1iqpfZ0UU9y5aWSPfG5OZQLx"))

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.getenv("SECRET_KEY", "event-planner-secret-key"),
    UPLOAD_FOLDER=UPLOAD_FOLDER,
    SESSION_TYPE="filesystem",
    SESSION_FILE_DIR=os.path.join(BASE, "flask_session"),
    SESSION_PERMANENT=True,
    PERMANENT_SESSION_LIFETIME=timedelta(days=1),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=False,
)
os.makedirs(app.config["SESSION_FILE_DIR"], exist_ok=True)
Session(app)
CORS(app, supports_credentials=True, origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")])
bcrypt = Bcrypt(app)


# ==================== HELPERS ====================

def get_db():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "flaskuser"),
        password=os.getenv("DB_PASSWORD", "admin@123"),
        database=os.getenv("DB_NAME", "eventdb"),
        autocommit=False,
    )


def ok(message, code=200, **extra):
    return jsonify({"status": "success", "message": message, **extra}), code


def fail(code, message):
    return jsonify({"status": "failed", "message": message}), code


def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def save_image(file_storage):
    if not file_storage or not file_storage.filename:
        return None
    if not file_storage.mimetype.startswith("image/"):
        raise ValueError("Uploaded file must be an image")
    if not allowed_file(file_storage.filename):
        raise ValueError("Allowed image types: png, jpg, jpeg, gif, jfif, webp")

    safe = secure_filename(file_storage.filename)
    ext = os.path.splitext(safe)[1].lower()
    filename = f"{genotp()}_{int(datetime.now().timestamp())}{ext}"
    file_storage.save(os.path.join(app.config["UPLOAD_FOLDER"], filename))
    return filename


def delete_image(filename):
    if filename:
        path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
        if os.path.exists(path):
            os.remove(path)


def serialize_row(row):
    if not row:
        return row
    out = {}
    for k, v in row.items():
        if isinstance(v, (datetime, date)):
            out[k] = v.isoformat()[:10]
        elif hasattr(v, "__float__"):
            out[k] = float(v)
        else:
            out[k] = v
    if "image" in out:
        out["image_url"] = (
            url_for("static", filename=f"uploads/{out['image']}", _external=True)
            if out["image"]
            else None
        )
    return out


def login_required(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("userid"):
            return fail(401, "Please login first")
        return fn(*args, **kwargs)
    return wrapped


def check_event_access(cur, event_id):
    cur.execute("SELECT * FROM events WHERE id=%s", (event_id,))
    ev = cur.fetchone()
    if not ev:
        return None
    if session.get("role") != "admin" and ev["owner_id"] != session.get("userid"):
        return None
    return ev


@app.get("/")
def health():
    return ok("Event Planning & Management API is running")


# ==================== AUTH ROUTES ====================

@app.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = (data.get("password") or "").strip()
    phone = (data.get("phone") or "").strip()
    role = data.get("role") if data.get("role") in ("user", "planner") else "user"

    if not name or not EMAIL_RE.match(email) or len(password) < 6:
        return fail(400, "Name, valid email, and password (min 6 chars) are required")

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT id, account_status FROM users WHERE email=%s", (email,))
        existing = cur.fetchone()
        if existing and existing["account_status"] == "active":
            return fail(409, "Account already exists, please login")

        otp = genotp()
        expiry = datetime.now() + timedelta(minutes=15)
        hashed = bcrypt.generate_password_hash(password).decode("utf-8")

        if existing:
            cur.execute(
                "UPDATE users SET name=%s, password_hash=%s, phone=%s, role=%s, otp=%s, otp_expiry=%s WHERE id=%s",
                (name, hashed, phone, role, otp, expiry, existing["id"]),
            )
        else:
            cur.execute(
                """INSERT INTO users (name, email, password_hash, phone, role, account_status, otp, otp_expiry)
                   VALUES (%s, %s, %s, %s, %s, 'inactive', %s, %s)""",
                (name, email, hashed, phone, role, otp, expiry),
            )
        db.commit()
        send_mail(email, "Verify your Event Planner account", f"Your OTP is: {otp}\nValid for 15 minutes.")
        return ok("OTP sent to your email", email=email)
    except Error:
        if db:
            db.rollback()
        return fail(500, "Registration failed")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.post("/auth/verify-otp")
def verify_otp():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    otp = (data.get("otp") or "").strip()

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT id, account_status, otp, otp_expiry FROM users WHERE email=%s", (email,))
        u = cur.fetchone()
        if not u:
            return fail(404, "User not found")
        if u["account_status"] == "active":
            return fail(400, "Already verified, please login")
        if u["otp"] != otp:
            return fail(400, "Invalid OTP")
        if u["otp_expiry"] and datetime.now() > u["otp_expiry"]:
            return fail(400, "OTP expired")

        cur.execute("UPDATE users SET account_status='active', otp=NULL, otp_expiry=NULL WHERE id=%s", (u["id"],))
        db.commit()
        return ok("Account verified successfully")
    except Error:
        if db:
            db.rollback()
        return fail(500, "Verification error")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT id, name, email, password_hash, role, account_status FROM users WHERE email=%s", (email,))
        u = cur.fetchone()
        if not u:
            return fail(404, "No account found")
        if u["account_status"] != "active":
            return fail(403, "Please verify your OTP first")
        if not bcrypt.check_password_hash(u["password_hash"], password):
            return fail(401, "Invalid password")

        user_data = {"userid": u["id"], "name": u["name"], "email": u["email"], "role": u["role"]}
        session.clear()
        session.permanent = True
        session.update(user_data)
        return ok("Login successful", user=user_data)
    except Error:
        return fail(500, "Login error")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.get("/auth/me")
def auth_me():
    if not session.get("userid"):
        return fail(401, "Not logged in")
    return ok("Active session", user={k: session[k] for k in ("userid", "name", "email", "role")})


@app.post("/auth/logout")
def logout():
    session.clear()
    return ok("Logged out")


@app.post("/auth/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT id FROM users WHERE email=%s AND account_status='active'", (email,))
        u = cur.fetchone()
        if u:
            token = endata({"userid": u["id"], "email": email})
            origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
            send_mail(email, "Reset Password", f"Reset your password: {origin}/reset-password?token={token}")
        return ok("If registered, a reset link has been sent")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.post("/auth/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = data.get("token") or ""
    password = (data.get("password") or data.get("new_password") or "").strip()
    if not token or len(password) < 6:
        return fail(400, "Token and password (min 6 chars) required")

    db = cur = None
    try:
        payload = dndata(token)
        email = payload.get("email") if isinstance(payload, dict) else payload
        hashed = bcrypt.generate_password_hash(password).decode("utf-8")
        db = get_db()
        cur = db.cursor()
        cur.execute("UPDATE users SET password_hash=%s WHERE email=%s", (hashed, email))
        db.commit()
        return ok("Password reset successful")
    except Exception:
        if db:
            db.rollback()
        return fail(400, "Invalid or expired reset token")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


# ==================== EVENT MANAGEMENT (CRUD + IMAGE UPLOAD) ====================

@app.get("/events")
def get_events():
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT * FROM events ORDER BY event_date ASC")
        return ok("Events retrieved", events=[serialize_row(r) for r in cur.fetchall()])
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.get("/events/my")
@login_required
def get_my_events():
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT * FROM events WHERE owner_id=%s ORDER BY event_date ASC", (session["userid"],))
        return ok("My events retrieved", events=[serialize_row(r) for r in cur.fetchall()])
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.get("/events/<int:event_id>")
def get_event_details(event_id):
    """Returns full event plan: details, vendors, tasks, guests, and budget summary."""
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute("SELECT * FROM events WHERE id=%s", (event_id,))
        ev = cur.fetchone()
        if not ev:
            return fail(404, "Event not found")

        cur.execute("SELECT * FROM event_vendors WHERE event_id=%s", (event_id,))
        vendors = [serialize_row(v) for v in cur.fetchall()]

        cur.execute("SELECT * FROM event_tasks WHERE event_id=%s ORDER BY due_date ASC", (event_id,))
        tasks = [serialize_row(t) for t in cur.fetchall()]

        cur.execute("SELECT * FROM event_guests WHERE event_id=%s", (event_id,))
        guests = [serialize_row(g) for g in cur.fetchall()]

        total_vendor_cost = sum(v["cost"] for v in vendors)
        budget = float(ev.get("budget") or 0)

        return ok(
            "Event plan fetched",
            event=serialize_row(ev),
            vendors=vendors,
            tasks=tasks,
            guests=guests,
            budget_summary={
                "planned_budget": budget,
                "allocated_cost": total_vendor_cost,
                "remaining_budget": round(budget - total_vendor_cost, 2),
            },
        )
    finally:
        if cur:
            cur.close()
        if db:
            db.close()



@app.post("/events")
@login_required
def create_event():
    form = request.form

    title = (form.get("title") or "").strip()
    event_type = (form.get("event_type") or "Other").strip()
    description = (form.get("description") or "").strip()
    event_date = (form.get("event_date") or form.get("date") or "").strip()
    venue = (form.get("venue") or form.get("location") or "").strip()

    if not title:
        return fail(400, "Title is required")

    if not event_date:
        return fail(400, "Event date is required")

    if not venue:
        return fail(400, "Venue is required")

    try:
        budget = float(form.get("budget") or 0)
        guest_count = int(form.get("guest_count") or 50)
        ticket_price = float(form.get("ticket_price") or form.get("price") or 0)
    except (ValueError, TypeError):
        return fail(400, "Invalid numeric values")

    saved_img = None
    db = cur = None

    try:
        img_file = request.files.get("image")

        if img_file and img_file.filename:
            saved_img = save_image(img_file)

        db = get_db()
        cur = db.cursor()

        cur.execute(
            """INSERT INTO events
            (owner_id, title, event_type, description, event_date,
             event_time, venue, guest_count, budget, ticket_price, image)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (
                session["userid"], title, event_type, description,
                event_date, form.get("event_time") or "10:00 AM",
                venue, guest_count, budget, ticket_price, saved_img
            )
        )

        db.commit()

        return ok(
            "Event created successfully",
            code=201,
            id=cur.lastrowid,
            event_id=cur.lastrowid
        )

    except ValueError as e:
        if db:
            db.rollback()
        delete_image(saved_img)
        return fail(400, str(e))

    except Error:
        if db:
            db.rollback()
        delete_image(saved_img)
        return fail(500, "Could not create event")

    finally:
        if cur:
            cur.close()
        if db:
            db.close()



@app.put("/events/<int:event_id>")
@login_required
def update_event(event_id):
    db = cur = None
    new_img = None

    try:
        db = get_db()
        cur = db.cursor(dictionary=True)

        ev = check_event_access(cur, event_id)

        if not ev:
            return fail(404, "Event not found or unauthorized")

        data = request.form

        title = (data.get("title") or ev["title"] or "").strip()

        if not title:
            return fail(400, "Title is required")

        event_type = (data.get("event_type") or ev["event_type"] or "Other").strip()
        description = (data.get("description") if "description" in data else ev.get("description") or "").strip()

        event_date = (
            data.get("event_date")
            or data.get("date")
            or str(ev["event_date"])
        ).strip()

        venue = (
            data.get("venue")
            or data.get("location")
            or ev["venue"]
            or ""
        ).strip()

        event_time = data.get("event_time") or ev.get("event_time") or "10:00 AM"

        guest_count = int(data.get("guest_count") or ev["guest_count"])
        budget = float(data.get("budget") if data.get("budget") is not None else ev["budget"])
        ticket_price = float(data.get("ticket_price") or data.get("price") or ev["ticket_price"])
        status = data.get("status") or ev["status"]

        img_file = request.files.get("image")
        final_img = ev["image"]

        if img_file and img_file.filename:
            new_img = save_image(img_file)
            final_img = new_img

        cur.execute(
            """UPDATE events
            SET title=%s, event_type=%s, description=%s,
                event_date=%s, event_time=%s, venue=%s,
                guest_count=%s, budget=%s, ticket_price=%s,
                status=%s, image=%s
            WHERE id=%s""",
            (
                title, event_type, description, event_date,
                event_time, venue, guest_count, budget,
                ticket_price, status, final_img, event_id
            )
        )

        db.commit()

        if new_img and ev["image"]:
            delete_image(ev["image"])

        return ok("Event updated successfully")

    except (ValueError, TypeError) as e:
        if db:
            db.rollback()
        delete_image(new_img)
        return fail(400, f"Invalid event data: {str(e)}")

    except Error:
        if db:
            db.rollback()
        delete_image(new_img)
        return fail(500, "Could not update event")

    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.delete("/events/<int:event_id>")
@login_required
def delete_event(event_id):
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        ev = check_event_access(cur, event_id)
        if not ev:
            return fail(404, "Event not found or unauthorized")

        cur.execute("DELETE FROM events WHERE id=%s", (event_id,))
        db.commit()
        delete_image(ev.get("image"))
        return ok("Event deleted")
    except Error:
        if db:
            db.rollback()
        return fail(500, "Could not delete event")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()
@app.route('/upload-image', methods=['POST'])
def upload_image():

    if 'image' not in request.files:
        return jsonify({'message': 'Image is required'}), 400

    image = request.files['image']

    if image.filename == '':
        return jsonify({'message': 'Please select an image'}), 400

    filename = secure_filename(image.filename)
    image.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))

    return jsonify({
        'message': 'Image uploaded successfully',
        'image': filename
    }), 200            


# ==================== VENDORS / SERVICES ====================

@app.post("/events/<int:event_id>/vendors")
@login_required
def add_vendor(event_id):
    data = request.get_json(silent=True) or {}
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        if not check_event_access(cur, event_id):
            return fail(404, "Event not found or unauthorized")

        cur.execute(
            """INSERT INTO event_vendors (event_id, service_category, vendor_name, contact_phone, cost, payment_status, notes)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (
                event_id,
                data.get("service_category", "General"),
                data.get("vendor_name", "").strip(),
                data.get("contact_phone", ""),
                float(data.get("cost", 0)),
                data.get("payment_status", "unpaid"),
                data.get("notes", ""),
            ),
        )
        db.commit()
        return ok("Vendor added to event", code=201, vendor_id=cur.lastrowid)
    except Error:
        if db:
            db.rollback()
        return fail(500, "Could not add vendor")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.delete("/vendors/<int:vendor_id>")
@login_required
def delete_vendor(vendor_id):
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor()
        cur.execute("DELETE FROM event_vendors WHERE id=%s", (vendor_id,))
        db.commit()
        return ok("Vendor removed")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


# ==================== PLANNING TASKS / CHECKLIST ====================

@app.post("/events/<int:event_id>/tasks")
@login_required
def add_task(event_id):
    data = request.get_json(silent=True) or {}
    title = (data.get("task_title") or "").strip()
    if not title:
        return fail(400, "Task title is required")

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        if not check_event_access(cur, event_id):
            return fail(404, "Event not found or unauthorized")

        cur.execute(
            "INSERT INTO event_tasks (event_id, task_title, due_date) VALUES (%s, %s, %s)",
            (event_id, title, data.get("due_date") or None),
        )
        db.commit()
        return ok("Task added", code=201, task_id=cur.lastrowid)
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.patch("/tasks/<int:task_id>/toggle")
@login_required
def toggle_task(task_id):
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor()
        cur.execute("UPDATE event_tasks SET is_completed = NOT is_completed WHERE id=%s", (task_id,))
        db.commit()
        return ok("Task status updated")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


# ==================== GUEST LIST & RSVP ====================

@app.post("/events/<int:event_id>/guests")
@login_required
def add_guest(event_id):
    data = request.get_json(silent=True) or {}
    name = (data.get("guest_name") or "").strip()
    if not name:
        return fail(400, "Guest name is required")

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        if not check_event_access(cur, event_id):
            return fail(404, "Event not found or unauthorized")

        cur.execute(
            """INSERT INTO event_guests (event_id, guest_name, guest_email, guest_phone, rsvp_status)
               VALUES (%s, %s, %s, %s, %s)""",
            (event_id, name, data.get("guest_email", ""), data.get("guest_phone", ""), data.get("rsvp_status", "pending")),
        )
        db.commit()
        return ok("Guest added", code=201, guest_id=cur.lastrowid)
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.patch("/guests/<int:guest_id>/rsvp")
@login_required
def update_guest_rsvp(guest_id):
    data = request.get_json(silent=True) or {}
    status = data.get("rsvp_status")
    if status not in ("pending", "attending", "declined"):
        return fail(400, "Invalid RSVP status")

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor()
        cur.execute("UPDATE event_guests SET rsvp_status=%s WHERE id=%s", (status, guest_id))
        db.commit()
        return ok("RSVP updated")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


# ==================== RAZORPAY PAYMENTS & PDF INVOICE ====================

@app.post("/payment/create-order")
@login_required
def create_payment_order():
    data = request.get_json(silent=True) or {}
    event_id = data.get("event_id")
    amount = float(data.get("amount", 0))
    payment_for = data.get("payment_for", "Event Booking / Package")

    if not event_id or amount <= 0:
        return fail(400, "Valid event_id and positive amount required")

    db = cur = None
    try:
        order = razorpay_client.order.create({
            "amount": int(round(amount * 100)),
            "currency": "INR",
            "receipt": f"ev_{event_id}_u_{session['userid']}",
        })

        db = get_db()
        cur = db.cursor()
        cur.execute(
            """INSERT INTO event_payments (user_id, event_id, payment_for, amount, razorpay_order_id, status)
               VALUES (%s, %s, %s, %s, %s, 'pending')""",
            (session["userid"], event_id, payment_for, amount, order["id"]),
        )
        db.commit()

        return ok("Razorpay order created", order=order, razorpay_key=RAZORPAY_KEY_ID)
    except Exception as e:
        if db:
            db.rollback()
        return fail(500, f"Payment order error: {str(e)}")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.post("/payment/verify")
@login_required
def verify_payment():
    data = request.get_json(silent=True) or {}
    order_id = data.get("razorpay_order_id")
    payment_id = data.get("razorpay_payment_id")
    signature = data.get("razorpay_signature")

    try:
        razorpay_client.utility.verify_payment_signature({
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature,
        })
    except razorpay.errors.SignatureVerificationError:
        return fail(400, "Invalid payment signature")

    db = cur = None
    try:
        db = get_db()
        cur = db.cursor()
        cur.execute(
            "UPDATE event_payments SET razorpay_payment_id=%s, status='paid' WHERE razorpay_order_id=%s",
            (payment_id, order_id),
        )
        db.commit()
        return ok("Payment verified successfully", payment_id=payment_id)
    except Error:
        if db:
            db.rollback()
        return fail(500, "Database update failed")
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


@app.get("/payment/invoice/<int:payment_id>")
@login_required
def download_invoice(payment_id):
    db = cur = None
    try:
        db = get_db()
        cur = db.cursor(dictionary=True)
        cur.execute(
            """SELECT p.*, e.title AS event_title, e.event_date, e.venue
               FROM event_payments p
               JOIN events e ON p.event_id = e.id
               WHERE p.id=%s AND p.user_id=%s""",
            (payment_id, session["userid"]),
        )
        rec = cur.fetchone()
        if not rec:
            return fail(404, "Invoice not found")

        buf = BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4)
        styles = getSampleStyleSheet()
        elements = [
            Paragraph("<b>EVENT PLANNER - PAYMENT RECEIPT</b>", styles["Title"]),
            Spacer(1, 12),
            Paragraph(f"<b>Receipt #:</b> {rec['id']}<br/><b>Payment ID:</b> {rec['razorpay_payment_id'] or 'N/A'}<br/><b>Status:</b> {rec['status'].upper()}", styles["BodyText"]),
            Spacer(1, 10),
            HRFlowable(width="100%"),
            Spacer(1, 12),
        ]

        table_data = [
            ["Event", "Date", "Venue", "Description", "Amount"],
            [rec["event_title"], str(rec["event_date"]), rec["venue"], rec["payment_for"], f"INR {float(rec['amount']):.2f}"],
        ]
        tbl = Table(table_data, colWidths=[110, 80, 100, 130, 80])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0d6efd")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 1, colors.black),
        ]))
        elements.extend([tbl, Spacer(1, 20), Paragraph("Thank you for planning your event with us!", styles["Italic"])])

        doc.build(elements)
        buf.seek(0)
        res = make_response(buf.getvalue())
        res.headers["Content-Type"] = "application/pdf"
        res.headers["Content-Disposition"] = f"attachment; filename=event_receipt_{payment_id}.pdf"
        return res
    finally:
        if cur:
            cur.close()
        if db:
            db.close()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)