import os
from pathlib import Path
from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from supabase import create_client, Client
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash, check_password_hash

env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

app = Flask(
    __name__,
    template_folder="../templates",
    static_folder="../static"
)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "agriprice-secret-key-2026")

supabase: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_PUBLISHABLE_KEY")
)

def ensure_default_admin():
    try:
        existing = supabase.table("users").select("id").eq("email", "admin@agriprice.com").execute()
        if not existing.data:
            supabase.table("users").insert({
                "full_name": "Platform Admin",
                "email": "admin@agriprice.com",
                "password_hash": generate_password_hash("admin123"),
                "role": "admin",
                "mobile_no": "0000000000",
                "address": "HQ",
                "city": "Surat",
                "state": "Gujarat",
                "country": "India",
                "pincode": "395007"
            }).execute()
    except Exception as e:
        print("Admin setup note:", e)

ensure_default_admin()

# --- AUTHENTICATION ROUTES ---
@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "GET":
        return render_template(
            "login.html",
            error=request.args.get("error"),
            success=request.args.get("success")
        )

    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")

    res = supabase.table("users").select("*").eq("email", email).execute()
    if not res.data:
        return render_template("login.html", error="No account found with that email.")

    user = res.data[0]
    if not check_password_hash(user["password_hash"], password):
        return render_template("login.html", error="Incorrect password.")

    session["user_id"] = user["id"]
    session["user_name"] = user["full_name"]
    session["user_phone"] = user.get("mobile_no", "")
    session["user_city"] = f"{user.get('city', '')}, {user.get('state', '')}".strip(", ")
    session["role"] = user["role"]

    if user["role"] == "admin":
        return redirect(url_for("admin_panel"))
    elif user["role"] == "farmer":
        return redirect(url_for("farmer_panel"))
    return redirect(url_for("customer_panel"))

@app.route("/register", methods=["POST"])
def register():
    form_data = {
        "role": request.form.get("role", "").strip(),
        "full_name": request.form.get("full_name", "").strip(),
        "email": request.form.get("email", "").strip().lower(),
        "mobile_no": request.form.get("mobile_no", "").strip(),
        "address": request.form.get("address", "").strip(),
        "city": request.form.get("city", "").strip(),
        "state": request.form.get("state", "").strip(),
        "country": request.form.get("country", "").strip(),
        "pincode": request.form.get("pincode", "").strip()
    }
    password = request.form.get("password", "")

    field_labels = {
        "role": "Account Role",
        "full_name": "Full Name",
        "email": "Email Address",
        "mobile_no": "Mobile Number",
        "address": "Address",
        "city": "City",
        "state": "State",
        "country": "Country",
        "pincode": "Pincode"
    }
    missing = [label for key, label in field_labels.items() if not form_data[key]]
    if not password.strip():
        missing.append("Password")

    if missing:
        return render_template(
            "login.html",
            error=f"All fields are mandatory. Missing: {', '.join(missing)}.",
            active_tab="register",
            form_data=form_data
        )

    if form_data["role"] not in ["customer", "farmer"]:
        return render_template(
            "login.html",
            error="Please select either Customer or Farmer.",
            active_tab="register",
            form_data=form_data
        )

    if not form_data["mobile_no"].isdigit() or len(form_data["mobile_no"]) != 10:
        return render_template(
            "login.html",
            error="Please enter a valid 10-digit mobile number.",
            active_tab="register",
            form_data=form_data
        )

    if not form_data["pincode"].isdigit() or len(form_data["pincode"]) != 6:
        return render_template(
            "login.html",
            error="Please enter a valid 6-digit Pincode.",
            active_tab="register",
            form_data=form_data
        )

    if len(password) < 6:
        return render_template(
            "login.html",
            error="Password must be at least 6 characters long.",
            active_tab="register",
            form_data=form_data
        )

    existing = supabase.table("users").select("id").eq("email", form_data["email"]).execute()
    if existing.data:
        return render_template(
            "login.html",
            error="Email is already registered. Please log in.",
            active_tab="register",
            form_data=form_data
        )

    res = supabase.table("users").insert({
        "full_name": form_data["full_name"],
        "email": form_data["email"],
        "mobile_no": form_data["mobile_no"],
        "password_hash": generate_password_hash(password),
        "role": form_data["role"],
        "address": form_data["address"],
        "city": form_data["city"],
        "state": form_data["state"],
        "country": form_data["country"],
        "pincode": form_data["pincode"]
    }).execute()

    user = res.data[0]
    session["user_id"] = user["id"]
    session["user_name"] = user["full_name"]
    session["user_phone"] = user["mobile_no"]
    session["user_city"] = f"{user['city']}, {user['state']}"
    session["role"] = user["role"]

    if form_data["role"] == "farmer":
        return redirect(url_for("farmer_panel"))
    return redirect(url_for("customer_panel"))

@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login", success="You have been logged out."))

# --- PROTECTED PANEL ROUTES ---
@app.route("/")
def customer_panel():
    if "user_id" not in session:
        return redirect(url_for("login"))
    if session.get("role") != "customer":
        return redirect(url_for("login", error="Please log in with a Customer account to view the Customer Market."))
    return render_template("index.html", user_name=session["user_name"], role=session["role"])

@app.route("/farmer")
def farmer_panel():
    if "user_id" not in session:
        return redirect(url_for("login"))
    if session.get("role") != "farmer":
        return redirect(url_for("login", error="Please log in with a Farmer account to access the Farmer Panel."))
    return render_template(
        "farmer.html",
        user_name=session["user_name"],
        user_phone=session.get("user_phone", ""),
        role=session["role"]
    )

@app.route("/admin")
def admin_panel():
    if "user_id" not in session:
        return redirect(url_for("login"))
    if session.get("role") != "admin":
        return redirect(url_for("login", error="Admin credentials required to access the Admin Panel."))
    return render_template("admin.html", user_name=session["user_name"], role=session["role"])

# --- ADMIN USERS DIRECTORY API ---
@app.route("/api/admin/users", methods=["GET"])
def get_all_users():
    if session.get("role") != "admin":
        return jsonify({"error": "Admin access required"}), 403
    try:
        response = supabase.table("users").select(
            "id, full_name, email, role, mobile_no, address, city, state, country, pincode, created_at"
        ).order("created_at", desc=True).execute()
        return jsonify(response.data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
def delete_user(user_id):
    if session.get("role") != "admin":
        return jsonify({"error": "Admin access required"}), 403
    if user_id == session.get("user_id"):
        return jsonify({"error": "You cannot delete your own admin account"}), 400
    try:
        supabase.table("users").delete().eq("id", user_id).execute()
        return jsonify({"deleted": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- MARKET PRICES API ---
@app.route("/api/prices", methods=["GET"])
def get_prices():
    if "user_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    try:
        response = supabase.table("market_prices").select("*").order("id", desc=True).execute()
        return jsonify(response.data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/prices", methods=["POST"])
def add_price():
    if session.get("role") != "admin":
        return jsonify({"error": "Admin access required"}), 403
    try:
        data = request.json
        new_price = {
            "crop_name": data["crop_name"],
            "mandi_location": data["mandi_location"],
            "price_per_kg": float(data["price_per_kg"])
        }
        response = supabase.table("market_prices").insert(new_price).execute()
        return jsonify(response.data), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/prices/<int:price_id>", methods=["DELETE"])
def delete_price(price_id):
    if session.get("role") != "admin":
        return jsonify({"error": "Admin access required"}), 403
    try:
        supabase.table("market_prices").delete().eq("id", price_id).execute()
        return jsonify({"deleted": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- FARMER PRODUCTS API ---
@app.route("/api/products", methods=["GET"])
def get_products():
    if "user_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401
    try:
        response = supabase.table("farmer_products").select("*").order("created_at", desc=True).execute()
        return jsonify(response.data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/products", methods=["POST"])
def add_product():
    if session.get("role") not in ["farmer", "admin"]:
        return jsonify({"error": "Farmer access required"}), 403
    try:
        data = request.json
        organic_status = data["organic_status"]
        initial_verification = "Not Required" if organic_status == "Conventional" else "Pending"

        new_item = {
            "farmer_name": data["farmer_name"],
            "contact_phone": data.get("contact_phone") or session.get("user_phone", "Not provided"),
            "crop_name": data["crop_name"],
            "quantity_kg": float(data.get("quantity_kg", 0)),
            "expected_price": float(data["expected_price"]),
            "organic_status": organic_status,
            "certificate_id": data.get("certificate_id") or "N/A",
            "verification_status": initial_verification,
            "image_url": data.get("image_url", "").strip()
        }
        response = supabase.table("farmer_products").insert(new_item).execute()
        return jsonify(response.data), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/products/<int:product_id>/verify", methods=["PATCH"])
def verify_product(product_id):
    if session.get("role") != "admin":
        return jsonify({"error": "Admin access required"}), 403
    try:
        data = request.json
        status = data.get("verification_status")
        response = supabase.table("farmer_products").update(
            {"verification_status": status}
        ).eq("id", product_id).execute()
        return jsonify(response.data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/products/<int:product_id>", methods=["DELETE"])
def delete_product(product_id):
    if session.get("role") not in ["farmer", "admin"]:
        return jsonify({"error": "Unauthorized"}), 403
    try:
        supabase.table("farmer_products").delete().eq("id", product_id).execute()
        return jsonify({"deleted": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)