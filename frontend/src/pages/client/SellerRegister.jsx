import { Form, Input, Button, Card, Typography, message, Checkbox } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useRegisterSellerMutation } from '../../services/authApi';

const { Title } = Typography;

function SellerRegister() {
    const navigate = useNavigate();
    const [registerSeller, { isLoading }] =useRegisterSellerMutation();
    const handleRegister = async (values) => {
        try {
            const response = await registerSeller({
                fullName: values.fullName,
                email: values.email,
                mobile: values.mobile,
                password: values.password,
                gstNumber: values.gstNumber,
                address: values.address,
            }).unwrap();
            message.info(response.message || 'Seller registered successfully. Please wait for approval.');
            navigate('/login');
        }catch(error) {
            console.error('Seller registration error:', error);
            const errorMessage = Array.isArray(error?.data?.message) ? error.data.message.join(', ') : error?.data?.message || 'Registration failed';
            message.error(errorMessage);
        }
    };
    return (
        <div className="seller-register-container">
            <Card className="seller-register-card">
                <Title level ={3}>Create seller account</Title>
                <Form layout="vertical" onFinish={handleRegister}>
                    <Form.Item label="Full Name" name="fullName" rules={[ { required: true, message: "Enter your full name"},]}>
                        <Input placeholder="Enter your full name"/>
                    </Form.Item>
                    <Form.Item label ="Email" name="email" rules={[ { required: true, message: "Enter your email"},
                        { type: 'email', message: 'Enter a valid email address'},
                    ]}>
                        <Input placeholder="You@example.com"/>
                    </Form.Item>
                    <Form.Item label="Mobile Number" name="mobile" rules={[ { required: true, message: 'Enter your mobile number'},
                        { pattern: /^[6-9]\d{9}$/, message: 'Enter a valid 10-digit mobile number',}, ]}>
                        <Input maxLength={10} placeholder="10-digit mobile number"/>
                    </Form.Item>
                    <Form.Item label="Password" name="password" rules={[ { required: true, message: 'Enter your password'},
                        { min: 8, message: 'Password must be at least 8 characters'},]}>
                        <Input.Password placeholder="At least 8 characters" />
                    </Form.Item>
                    <Form.Item label="GST Number" name="gstNumber" rules={[  { required: true, message: 'Enter your GST number'},
                        { pattern: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/,
                        message: 'Enter a valid GST number',}, ]}>
                        <Input maxLength={15} placeholder="e.g. 22AAAAA0000A1Z5" style={{ textTransform: 'uppercase'}} onChange={(e) => {e.target.value = e.target.value.toUpperCase()}}/>
                    </Form.Item>
                    <Form.Item label="Address (optional)" name="address">
                        <Input.TextArea rows={2} placeholder="Shop or business address"/>
                    </Form.Item>
                    <Form.Item name="terms" valuePropName="checked" rules={[ { validator: (_, value) => value ? Promise.resolve() : Promise.reject( new Error('Please accept the Terms & Conditions')),},]}>
                        <Checkbox>I agree to the <Link to="/terms">Terms & Conditions</Link></Checkbox>
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block loading={isLoading} disabled={isLoading} className="seller-register-button">Register</Button>
                </Form>
                <p className="seller-login-link">Already a seller? <Link to="/login">Login</Link></p>
            </Card>
        </div>
    );
}
export default SellerRegister;