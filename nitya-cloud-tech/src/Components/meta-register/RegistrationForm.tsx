"use client";

import { useState } from "react";
import Input from "./Input";
import Select from "./Select";
import Button from "./Button";
import { useRouter } from "next/navigation";
import Loader from "./Loader";
const initialFormData = {
  fullName: "",
  email: "",
  phone: "",
  college: "",
  qualification: "",
  currentYear: "",
  course: "Microsoft Fabric",
};

const RegistrationForm = () => {
  const router = useRouter();
  const [formData, setFormData] = useState(initialFormData);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/meta-register", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
  throw new Error(data.message || "Registration Failed");
}

// Reset form
setFormData(initialFormData);

// Redirect to success page
router.push("/meta-register/success");

     
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (  
<>  {loading && <Loader />}
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl bg-white p-8 shadow-lg"
    >
      <h2 className="text-2xl font-bold text-gray-800">
        Register Now
      </h2>

      <p className="text-sm text-gray-500">
        Fill in your details to reserve your seat.
      </p>

      {/* Success Message */}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700">
          {message}
        </div>
      )}

      {/* Error Message */}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Personal Information */}

      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-blue-600">
          Personal Information
        </h3>

       <Input
  label="Full Name"
  name="fullName"
  value={formData.fullName}
  onChange={handleChange}
  placeholder="Enter your full name"
  required
  disabled={loading}
/>

        <Input
          label="Email Address"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="Enter your email"
          required
          disabled={loading}
        />

        <Input
          label="Mobile Number"
          name="phone"
          type="tel"
          value={formData.phone}
          onChange={handleChange}
          placeholder="+91 xxxxxxxxxx"
          required
           disabled={loading}
        />
      </div>

      {/* Educational Information */}

      <div className="space-y-4">
       <h3 className="text-lg font-semibold text-blue-600">
  Educational 
</h3>

        <Input
          label="College Name"
          name="college"
          value={formData.college}
          onChange={handleChange}
          placeholder="Enter your college name"
          required
           disabled={loading}
        />

       <Select
  label="Qualification"
  name="qualification"
  value={formData.qualification}
  onChange={handleChange}
  disabled={loading}
  required
  options={[
    { label: "BCA", value: "BCA" },
    { label: "MCA", value: "MCA" },
    { label: "B.Tech", value: "B.Tech" },
    { label: "B.E.", value: "BE" },
    { label: "B.Sc.", value: "BSc" },
    { label: "Diploma", value: "Diploma" },
    { label: "Other", value: "Other" },
  ]}
/>

        <Select
          label="Current Year"
          name="currentYear"
          value={formData.currentYear}
          onChange={handleChange}
           disabled={loading}
          required
          options={[
            { label: "First Year", value: "First Year" },
            { label: "Second Year", value: "Second Year" },
            { label: "Third Year", value: "Third Year" },
            { label: "Final Year", value: "Final Year" },
            { label: "Graduate", value: "Graduate" },
          ]}
        />
      </div>

      {/* Course */}

      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-blue-600">
          Course
        </h3>

        <Select
          label="Interested Course"
          name="course"
          value={formData.course}
          onChange={handleChange}
           disabled={loading}
          required
          options={[
            {
              label: "Microsoft Fabric",
              value: "Microsoft Fabric",
            },
          ]}
        />
      </div>
<div className="rounded-xl border border-blue-100 bg-blue-50 p-4 hidden sm:block">
  <p className="text-sm font-medium text-blue-800">
    🎯 Limited seats available for the upcoming batch.
  </p>
</div>
      <Button
  type="submit"
  text="Register Now"
  disabled={loading}
/>
<p className="text-center text-xs leading-5 text-slate-500">
  By registering, you agree to receive course updates from
  <span className="font-semibold"> Nitya CloudTech</span>.<br />
  Your information is secure and will never be shared with third parties.
</p>
    </form>
    </>
  );
};

export default RegistrationForm;