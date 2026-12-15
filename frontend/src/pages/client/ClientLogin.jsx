import { useEffect, useState } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  message,
} from 'antd';
import { LockOutlined, MailOutlined, SafetyOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { api } from '../../services/api';

const { Title } = Typography;

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Must match OTP_TTL_SECONDS in backend/src/auth/otp.service.ts
const OTP_TTL_SECONDS = 300;

// Formats seconds as m:ss (e.g. 4:59)
function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// Reads the Nest error message (it can be a string or an array of strings).
async function readError(response, fallback) {
  try {
    const data = await response.json();
    return Array.isArray(data.message) ? data.message.join(', ') : data.message || fallback;
  } catch {
    return fallback;
  }
}

function ClientLogin() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [credentialsForm] = Form.useForm();
  const [otpForm] = Form.useForm();

  // 'credentials' = step 1 (username/email + password), 'otp' = step 2 (enter the emailed code)
  const [step, setStep] = useState('credentials');
  const [challenge, setChallenge] = useState(null); // { challengeId, email }
  const [isLoading, setIsLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState(null); // timestamp (ms) when the current OTP expires
  const [now, setNow] = useState(() => Date.now());

  // Tick once a second while the OTP step is showing
  useEffect(() => {
    if (step !== 'otp' || !expiresAt) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step, expiresAt]);

  const secondsLeft = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
  const isExpired = step === 'otp' && expiresAt !== null && secondsLeft === 0;

  const handleRequestOtp = async (values) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: values.identifier,
          password: values.password,
        }),
      });

      if (!response.ok) {
        const errorMessage = await readError(response, 'Login failed');
        if(errorMessage.toLowerCase().includes('blocked')){
          message.error('Your seller account has been blocked. Please contact the administrator for assistance.');
          return;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setChallenge({ challengeId: data.challengeId, email: data.email });
      setNow(Date.now());
      setExpiresAt(Date.now() + OTP_TTL_SECONDS * 1000);
      setStep('otp');
      message.success(`OTP sent to ${data.email}`);
    } catch (error) {
      message.error(error.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (values) => {
    if (isExpired) {
      message.error('OTP expired. Please login again.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          otp: values.otp,
        }),
      });

      if (!response.ok) {
        throw new Error(await readError(response, 'OTP verification failed'));
      }

      const data = await response.json();

      dispatch(api.util.resetApiState());
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('role', data.role);
      localStorage.setItem('username', data.username);

      if (data.role === 'ADMIN') {
        message.success('Admin login successful');
        navigate('/admin/dashboard', { replace: true });
      } else if (data.role === 'SELLER') {
        message.success('Seller login successful');
        navigate('/seller/dashboard', { replace: true });
      } else if (data.role === 'CLIENT') {
        message.success('Client login successful');
        navigate('/client/home', { replace: true });
      } else {
        message.error('Invalid user role');
        localStorage.clear();
        navigate('/login', { replace: true });
      }
    } catch(error){
      message.error(error.message || 'OTP verification failed');
    }finally {
      setIsLoading(false);
    }
  };

  const backToCredentials = () => {
    otpForm.resetFields();
    setChallenge(null);
    setExpiresAt(null);
    setStep('credentials');
  };

  if (step === 'otp') {
    return (
      <div className="login-container">
        <Card className="login-card">
          <Title level={2}>Enter OTP</Title>
          <p>Enter the 6-digit code sent to {challenge?.email}</p>

          <p style={{ color: isExpired ? '#ff4d4f' : undefined, fontWeight: 500 }}>
            {isExpired
              ? 'Code expired. Go back and login again to get a new code.'
              : `Code expires in ${formatTime(secondsLeft)}`}
          </p>

          <Form form={otpForm} layout="vertical" onFinish={handleVerifyOtp}>
            <Form.Item
              label="OTP"
              name="otp"
              rules={[
                { required: true, message: 'Enter the OTP' },
                { pattern: /^\d{6}$/, message: 'OTP must be 6 digits' },
              ]}
            >
              <Input
                prefix={<SafetyOutlined />}
                placeholder="6-digit code"
                size="large"
                maxLength={6}
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={isLoading}
              disabled={isExpired}
            >
              Verify &amp; Login
            </Button>
          </Form>

          <p className="register-link">
            <Button type="link" onClick={backToCredentials}>
              Back to login
            </Button>
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="login-container">
      <Card className="login-card">
        <Title level={2}>Login</Title>
        <p>Sign in to continue to your account</p>

        <Form form={credentialsForm} layout="vertical" onFinish={handleRequestOtp}>
          {/* //layout="vertical" displays the labels above input    */}
          <Form.Item
            label="Username or Email"
            name="identifier"
            rules={[{ required: true, message: 'Enter username or email' }]}
          >
            <Input
              prefix={<MailOutlined />}
              placeholder="Username or email"
              size="large"
            />
          </Form.Item>

          <Form.Item
            label="Password"
            name="password"
            rules={[{ required: true, message: 'Enter password' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Password"
              size="large"
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            block
            size="large"
            loading={isLoading}
          >
            Login
          </Button>
        </Form>

        <p className="register-link">
          Don&apos;t have an account? <Link to="/register">Register</Link>
        </p>
        <div className="login-divider">
          <span></span>
          <span>OR</span>
          <span></span>
        </div>
        <p className="seller-register-link">
          want to sell on our platform? {' '}
          <Link to="/seller/register">Register as a seller</Link>
        </p>
      </Card>
    </div>
  );
}

export default ClientLogin;
