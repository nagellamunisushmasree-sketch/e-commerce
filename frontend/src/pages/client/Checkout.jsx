import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  Popconfirm,
  Radio,
  Row,
  Space,
  Typography,
  message,
} from 'antd';
import { useNavigate } from 'react-router-dom';

import {
  useCreateAddressMutation,
  useDeleteAddressMutation,
  useGetAddressesQuery,
} from '../../services/addressesApi';

import { useGetEligibleCouponsQuery } from '../../services/couponApi';
import { useGetCartQuery } from '../../services/cartApi';
import { useCreateOrderMutation } from '../../services/orderApi';
import Loader from '../../components/common/Loader';

const { Title, Text } = Typography;

function Checkout() {
  const navigate = useNavigate();
  const [addressForm] = Form.useForm();

  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [showPaymentOptions, setShowPaymentOptions] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');

  // Coupon states
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [selectedCoupon, setSelectedCoupon] = useState(null);

  // API calls
  const {
    data: couponData = [],
    isLoading: couponsLoading,
  } = useGetEligibleCouponsQuery();

  const coupons = Array.isArray(couponData)
    ? couponData
    : couponData?.data || [];

  const {
    data: cartData,
    isLoading: cartLoading,
    error: cartError,
  } = useGetCartQuery();

  const {
    data: addressData,
    isLoading: addressesLoading,
    error: addressesError,
  } = useGetAddressesQuery();

  const [createAddress, { isLoading: savingAddress }] =
    useCreateAddressMutation();

  const [deleteAddress] = useDeleteAddressMutation();

  const [createOrder, { isLoading: placingOrder }] =
    useCreateOrderMutation();

  // Cart and address data
  const items = Array.isArray(cartData)
    ? cartData
    : cartData?.items || [];

  const addresses = Array.isArray(addressData)
    ? addressData
    : [];

  const activeAddressId = selectedAddressId ?? addresses[0]?.id;

  const showAddressForm =
    isAddingAddress || addresses.length === 0;

  // Calculate cart total
  const total = items.reduce(
    (sum, item) =>
      sum +
      Number(item.product?.price ?? item.price ?? 0) *
        item.quantity,
    0,
  );

  const discountAmount = selectedCoupon
    ? Number(selectedCoupon.discountAmount || 0)
    : 0;
  const discountedTotal = Math.max(
    0,
    Number((total - discountAmount).toFixed(2)),
  );

  // Apply coupon manually
  const handleApplyCoupon = () => {
    const code = couponCodeInput.trim().toUpperCase();

    if (!code) {
      message.warning('Please enter a coupon code');
      return;
    }

    const coupon = coupons.find(
      (item) => item.code.toUpperCase() === code,
    );

    if (!coupon) {
      message.error('Coupon not found or inactive');
      return;
    }

    setSelectedCoupon(coupon);
    setCouponCodeInput(coupon.code);

    message.success(`${coupon.code} selected`);
  };

  // Select coupon from available coupons
  const handleSelectCoupon = (coupon) => {
    setSelectedCoupon(coupon);
    setCouponCodeInput(coupon.code);

    message.success(`${coupon.code} selected`);
  };

  // Remove selected coupon
  const handleRemoveCoupon = () => {
    setSelectedCoupon(null);
    setCouponCodeInput('');

    message.info('Coupon removed');
  };

  // Add delivery address
  const handleAddAddress = async (values) => {
    try {
      const address = await createAddress(values).unwrap();

      setSelectedAddressId(address.id);
      setIsAddingAddress(false);
      addressForm.resetFields();

      message.success('Address saved');
    } catch (error) {
      message.error(
        error?.data?.message || 'Unable to save address',
      );
    }
  };

  // Delete delivery address
  const handleDeleteAddress = async (id) => {
    try {
      await deleteAddress(id).unwrap();

      if (selectedAddressId === id) {
        setSelectedAddressId(
          addresses.find((address) => address.id !== id)?.id ??
            null,
        );
      }

      message.success('Address removed');
    } catch (error) {
      message.error(
        error?.data?.message || 'Unable to remove address',
      );
    }
  };

  // Continue to payment section
  const handleCheckout = async () => {
    if (!activeAddressId) {
      message.error('Add or select a delivery address first');
      return;
    }

    if (!items.length) {
      message.error('Your cart is empty');
      return;
    }

    setShowPaymentOptions(true);

    setTimeout(() => {
      document
        .getElementById('payment-section')
        ?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
    }, 1000);
  };

  // Confirm order
  const handleConfirmOrder = async () => {
    if (!activeAddressId) {
      message.error('Please select a delivery address');
      return;
    }

    try {
      await createOrder({
        addressId: activeAddressId,
        paymentMethod,
        ...(selectedCoupon ? { couponCode: selectedCoupon.code } : {}),
      }).unwrap();

      message.success('Order placed successfully');
      navigate('/client/orders');
    } catch (error) {
      message.error(
        error?.data?.message || 'Order placement failed',
      );
    }
  };

  if (cartLoading || addressesLoading) return <Loader />;

  if (cartError) {
    return <p>Unable to load checkout details.</p>;
  }

  if (addressesError) {
    return <p>Unable to load saved addresses.</p>;
  }

  return (
    <>
      <Title level={2}>Checkout</Title>

      <Row gutter={[20, 20]} align="top">
        {/* DELIVERY ADDRESS */}
        <Col xs={24} lg={14}>
          <Card title="Delivery address">
            {addresses.length > 0 && (
              <Radio.Group
                className="checkout-address-list"
                value={activeAddressId}
                onChange={(event) =>
                  setSelectedAddressId(event.target.value)
                }
              >
                <Space
                  direction="vertical"
                  size="middle"
                  className="checkout-address-space"
                >
                  {addresses.map((address) => (
                    <Card
                      key={address.id}
                      size="small"
                      className="checkout-address-card"
                    >
                      <div className="checkout-address-row">
                        <Radio value={address.id}>
                          <span className="checkout-address-details">
                            <strong>
                              {address.recipientName}
                            </strong>
                            <span>{address.phone}</span>
                            <span>
                              {address.streetAddress},{' '}
                              {address.city}, {address.state}{' '}
                              {address.postalCode}
                            </span>
                          </span>
                        </Radio>

                        <Popconfirm
                          title="Remove this saved address?"
                          onConfirm={() =>
                            handleDeleteAddress(address.id)
                          }
                        >
                          <Button type="link" danger>
                            Remove
                          </Button>
                        </Popconfirm>
                      </div>
                    </Card>
                  ))}
                </Space>
              </Radio.Group>
            )}

            {addresses.length > 0 && !isAddingAddress && (
              <Button
                className="checkout-add-address"
                onClick={() => setIsAddingAddress(true)}
              >
                Add another address
              </Button>
            )}

            {showAddressForm && (
              <Card
                size="small"
                title={
                  addresses.length
                    ? 'Add a new address'
                    : 'Add a delivery address'
                }
                className="checkout-address-form-card"
              >
                <Form
                  form={addressForm}
                  layout="vertical"
                  onFinish={handleAddAddress}
                >
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Recipient name"
                        name="recipientName"
                        rules={[
                          {
                            required: true,
                            message: 'Enter the recipient name',
                          },
                        ]}
                      >
                        <Input autoComplete="name" />
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Phone"
                        name="phone"
                        rules={[
                          {
                            required: true,
                            message: 'Enter a phone number',
                          },
                        ]}
                      >
                        <Input autoComplete="tel" />
                      </Form.Item>
                    </Col>

                    <Col span={24}>
                      <Form.Item
                        label="Street address"
                        name="streetAddress"
                        rules={[
                          {
                            required: true,
                            message: 'Enter the street address',
                          },
                        ]}
                      >
                        <Input.TextArea
                          rows={2}
                          autoComplete="street-address"
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={8}>
                      <Form.Item
                        label="City"
                        name="city"
                        rules={[
                          {
                            required: true,
                            message: 'Enter the city',
                          },
                        ]}
                      >
                        <Input autoComplete="address-level2" />
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={8}>
                      <Form.Item
                        label="State"
                        name="state"
                        rules={[
                          {
                            required: true,
                            message: 'Enter the state',
                          },
                        ]}
                      >
                        <Input autoComplete="address-level1" />
                      </Form.Item>
                    </Col>

                    <Col xs={24} md={8}>
                      <Form.Item
                        label="Postal code"
                        name="postalCode"
                        rules={[
                          {
                            required: true,
                            message: 'Enter the postal code',
                          },
                        ]}
                      >
                        <Input autoComplete="postal-code" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Space>
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={savingAddress}
                    >
                      Save address
                    </Button>

                    {addresses.length > 0 && (
                      <Button
                        onClick={() => setIsAddingAddress(false)}
                      >
                        Cancel
                      </Button>
                    )}
                  </Space>
                </Form>
              </Card>
            )}
          </Card>
        </Col>

        {/* ORDER SUMMARY */}
        <Col xs={24} lg={10}>
          <Card title="Order summary">
            {items.length === 0 ? (
              <Alert
                type="info"
                message="Your cart is empty."
                showIcon
              />
            ) : (
              <Space
                direction="vertical"
                size="small"
                className="checkout-summary"
                style={{ width: '100%' }}
              >
                {/* PRODUCT DETAILS */}
                {items.map((item) => (
                  <div
                    className="checkout-summary-item"
                    key={item.id}
                  >
                    <Text>
                      {item.product?.name || item.name} ×{' '}
                      {item.quantity}
                    </Text>

                    <Text>
                      ₹
                      {(
                        Number(
                          item.product?.price ?? item.price ?? 0,
                        ) * item.quantity
                      ).toFixed(2)}
                    </Text>
                  </div>
                ))}

                {/* COUPON SECTION */}
                <div
                  className="checkout-coupon-section"
                  style={{
                    width: '100%',
                    marginTop: 20,
                    marginBottom: 16,
                  }}
                >
                  <Title level={5}>🎟️ Apply Coupon</Title>

                  <Space.Compact style={{ width: '100%' }}>
                    <Input
                      placeholder="Enter coupon code"
                      value={couponCodeInput}
                      onChange={(event) =>
                        setCouponCodeInput(event.target.value)
                      }
                      disabled={!!selectedCoupon}
                    />

                    {selectedCoupon ? (
                      <Button
                        danger
                        onClick={handleRemoveCoupon}
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        onClick={handleApplyCoupon}
                      >
                        Apply
                      </Button>
                    )}
                  </Space.Compact>

                  {selectedCoupon && (
                    <Alert
                      type="success"
                      showIcon
                      message={`${selectedCoupon.code} selected`}
                      description={`You save ₹${discountAmount.toFixed(2)}. The discount will be revalidated when placing the order.`}
                      style={{ marginTop: 12 }}
                    />
                  )}

                  <div style={{ marginTop: 16 }}>
                    <Text strong>Available Coupons</Text>

                    {couponsLoading ? (
                      <p>Loading coupons...</p>
                    ) : coupons.length === 0 ? (
                      <p>No coupons currently match your order.</p>
                    ) : (
                      <Space
                        direction="vertical"
                        style={{
                          width: '100%',
                          marginTop: 10,
                        }}
                      >
                        {coupons.map((coupon) => (
                          <Card
                            key={coupon.id}
                            size="small"
                            style={{
                              width: '100%',
                              borderColor:
                                selectedCoupon?.id === coupon.id
                                  ? '#c21870'
                                  : undefined,
                            }}
                          >
                            <Row
                              justify="space-between"
                              align="middle"
                              gutter={8}
                            >
                              <Col flex="auto">
                                <Text strong>
                                  {coupon.code}
                                </Text>

                                <br />

                                <Text type="secondary">
                                  {coupon.discountType ===
                                  'PRECENTAGE'
                                    ? `${coupon.discountValue}% discount`
                                    : coupon.discountType ===
                                      'FIXED_AMOUNT'
                                    ? `₹${coupon.discountValue} discount`
                                    : 'Free shipping'}
                                </Text>

                                <br />

                                <Text
                                  type="secondary"
                                  style={{ fontSize: 12 }}
                                >
                                  Minimum order: ₹
                                  {coupon.minimumOrderAmount}
                                </Text>
                              </Col>

                              <Col>
                                <Button
                                  size="small"
                                  type={
                                    selectedCoupon?.id === coupon.id
                                      ? 'primary'
                                      : 'default'
                                  }
                                  disabled={
                                    selectedCoupon?.id === coupon.id
                                  }
                                  onClick={() =>
                                    handleSelectCoupon(coupon)
                                  }
                                >
                                  {selectedCoupon?.id === coupon.id
                                    ? 'Selected'
                                    : 'Select'}
                                </Button>
                              </Col>
                            </Row>
                          </Card>
                        ))}
                      </Space>
                    )}
                  </div>
                </div>

                {/* ORDER TOTAL */}
                <div className="checkout-summary-total">
                  <Space direction="vertical" style={{ width: '100%' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text>Subtotal</Text>
                      <Text>₹{total.toFixed(2)}</Text>
                    </div>
                    {selectedCoupon && (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Text>Coupon discount ({selectedCoupon.code})</Text>
                        <Text type="success">
                          -₹{discountAmount.toFixed(2)}
                        </Text>
                      </div>
                    )}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text strong>Total</Text>
                      <Title level={4} style={{ margin: 0 }}>
                        ₹{discountedTotal.toFixed(2)}
                      </Title>
                    </div>
                  </Space>
                </div>
              </Space>
            )}

            <Button
              type="primary"
              block
              loading={placingOrder}
              disabled={!items.length || !activeAddressId}
              onClick={handleCheckout}
            >
              Place Order
            </Button>
          </Card>
        </Col>
      </Row>

      {/* PAYMENT SECTION */}
      {showPaymentOptions && (
        <>
          <div id="payment-section">
            <Card
              title={
                <span className="checkout-payment-title">
                  💳 Payment Method
                </span>
              }
              className="checkout-payment-card"
            >
              <Radio.Group
                value={paymentMethod}
                onChange={(event) =>
                  setPaymentMethod(event.target.value)
                }
                className="checkout-payment-options"
              >
                <Card
                  className={`checkout-payment-option ${
                    paymentMethod === 'COD' ? 'selected' : ''
                  }`}
                  onClick={() => setPaymentMethod('COD')}
                >
                  <Radio value="COD">
                    <span className="checkout-payment-details">
                      <strong>💵 Cash on Delivery</strong>
                      <span>
                        Pay with cash when your order arrives.
                      </span>
                    </span>
                  </Radio>
                </Card>

                <Card
                  className={`checkout-payment-option ${
                    paymentMethod === 'ONLINE' ? 'selected' : ''
                  }`}
                  onClick={() => setPaymentMethod('ONLINE')}
                >
                  <Radio value="ONLINE">
                    <span className="checkout-payment-details">
                      <strong>💳 Pay Online</strong>
                      <span>
                        Online payment processing is not enabled
                        yet; this method will be recorded with your
                        order.
                      </span>
                    </span>
                  </Radio>
                </Card>
              </Radio.Group>
            </Card>
          </div>

          <div className="checkout-confirm-wrapper">
            <Button
              type="primary"
              size="large"
              className="checkout-confirm-btn"
              loading={placingOrder}
              disabled={!activeAddressId || !items.length}
              onClick={handleConfirmOrder}
            >
              ✓ Confirm Order
            </Button>
          </div>
        </>
      )}
    </>
  );
}

export default Checkout;
