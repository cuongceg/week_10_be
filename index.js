const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const app = express();
const dotenv = require("dotenv");
dotenv.config();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

mongoose
.connect(process.env.MONGODB_URI || "")
.then(() => console.log("Connected to MongoDB"))
.catch((err) => console.error("MongoDB Error:", err));

const emailRegex = /^\S+@\S+\.\S+$/;

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Tên không được để trống"],
      minlength: [2, "Tên phải có ít nhất 2 ký tự"],
      trim: true,
    },
    age: {
      type: Number,
      required: [true, "Tuổi không được để trống"],
      min: [0, "Tuổi phải >= 0"],
      validate: {
        validator: Number.isInteger,
        message: "Tuổi phải là số nguyên",
      },
    },
    email: {
      type: String,
      required: [true, "Email không được để trống"],
      match: [emailRegex, "Email không hợp lệ"],
      trim: true,
      lowercase: true,
      unique: true,
    },
    address: { type: String, trim: true },
  },
  { timestamps: true }
);

const User = mongoose.model("User", UserSchema);

app.get("/api/users", async (req, res) => {
  try {
    const pageRaw = parseInt(req.query.page, 10) || 1;
    const limitRaw = parseInt(req.query.limit, 10) || 5;
    const search = (req.query.search || "").trim();

    const page = Math.max(1, Math.min(pageRaw, 10_000));
    const limit = Math.max(1, Math.min(limitRaw, 50));

    const filter =
      search.length > 0
        ? {
            $or: [
              { name: { $regex: search, $options: "i" } },
              { email: { $regex: search, $options: "i" } },
              { address: { $regex: search, $options: "i" } },
            ],
          }
        : {};

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      User.find(filter).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({ page, limit, total, totalPages, data });
  } catch (err) {
    res.status(500).json({ error: err.message || "Server error" });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    const { name, age, email, address } = req.body || {};
    const payload = {
      name: typeof name === "string" ? name.trim() : name,
      age,
      email: typeof email === "string" ? email.trim().toLowerCase() : email,
      address: typeof address === "string" ? address.trim() : address,
    };

    const newUser = await User.create(payload);
    res.status(201).json({
      message: "Tạo người dùng thành công",
      data: newUser,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(400).json({ error: "Email đã tồn tại" });
    }
    res.status(400).json({ error: err.message || "Bad request" });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, age, email, address } = req.body;
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { name, age, email, address },
      { new: true, runValidators: true } // Quan trọng
    );
    if (!updatedUser) {
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    }
    res.json({
      message: "Cập nhật người dùng thành công",
      data: updatedUser
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    }
    res.json({ message: "Xóa người dùng thành công" });
  } catch (err) {
    res.status(400).json({ error: err.message || "Bad request" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Endpoints: GET/POST /api/users, PUT/DELETE /api/users/:id");
});
