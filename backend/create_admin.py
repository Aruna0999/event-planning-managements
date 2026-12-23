"""Create (or reset) an admin account:  python create_admin.py admin@example.com Admin123 "Admin Name" """
import sys
from dotenv import load_dotenv
load_dotenv()
from flask_bcrypt import Bcrypt
from app import app, get_db

email = sys.argv[1] if len(sys.argv) > 1 else 'admin@event.com'
password = sys.argv[2] if len(sys.argv) > 2 else 'Admin@123'
name = sys.argv[3] if len(sys.argv) > 3 else 'Administrator'
with app.app_context():
    db = get_db()
    cur = db.cursor()
    h = Bcrypt(app).generate_password_hash(password).decode()
    cur.execute('select id from users where email=%s', [email])
    if cur.fetchone():
        cur.execute("update users set password_hash=%s, role='admin', account_status='active' where email=%s", [h, email])
    else:
        cur.execute("insert into users(name,email,password_hash,role,account_status) values(%s,%s,%s,'admin','active')", [name, email, h])
    db.commit()
    print(f'Admin ready: {email} / {password}')
