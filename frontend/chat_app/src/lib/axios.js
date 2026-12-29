import axios from "axios";
import toast from "react-hot-toast";

const devBaseURL =
     import.meta.env.VITE_API_URL ??
     `${window.location.protocol}//${window.location.hostname}:5001/api`;

export const axiosInstance = axios.create({
     baseURL: import.meta.env.MODE === "development" ? devBaseURL : "/api",
     withCredentials: true,
     timeout: 30000, // 30 second timeout
});

axiosInstance.interceptors.response.use(
     (response) => response,
     (error) => {
          if (error.response?.status === 429) {
               const message = error.response?.data?.message || "Too many requests. Please slow down.";
               toast.error(message);
          }

          return Promise.reject(error);
     }
);