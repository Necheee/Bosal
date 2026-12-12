import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5001/api',
    timeout: 12000, // Prevent requests from hanging indefinitely
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add interceptor to attach token if user is logged in
api.interceptors.request.use((config) => {
    try {
        const userInfo = localStorage.getItem('userInfo');
        if (userInfo) {
            const parsed = JSON.parse(userInfo);
            if (parsed?.token) {
                config.headers.Authorization = 'Bearer ' + parsed.token;
            }
        }
    } catch {
        // Clear corrupted auth storage instead of breaking all API calls
        localStorage.removeItem('userInfo');
    }
    return config;
});

export default api;
