import { useState } from 'react';
import {
    Button,
    Card,
    Modal,
    Table,
    Form,
    Input,
    InputNumber,
    Select,
    DatePicker,
    Switch,
    Space,
    Tag,
    Popconfirm,
    message,
} from 'antd';

import {
    PercentageOutlined,
    SearchOutlined,
} from '@ant-design/icons';

import dayjs from 'dayjs';

import {
    useGetCouponsQuery,
    useCreateCouponMutation,
    useUpdateCouponMutation,
    useDeleteCouponMutation,
} from '../../services/couponApi';

import Loader from '../../components/common/Loader';

function ManageCoupons() {
    const [form] = Form.useForm();

    const [open, setOpen] = useState(false);
    const [selectedCoupon, setSelectedCoupon] = useState(null);
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    const { data = [], isLoading, isFetching } = useGetCouponsQuery();

    const [createCoupon, { isLoading: isCreating }] =
        useCreateCouponMutation();

    const [updateCoupon, { isLoading: isUpdating }] =
        useUpdateCouponMutation();

    const [deleteCoupon] = useDeleteCouponMutation();

    const coupons = Array.isArray(data) ? data : data?.coupons || [];

    // Get coupon status
    const getCouponStatus = (coupon) => {
        const now = dayjs();

        if (!coupon.isActive) return 'Inactive';

        if (coupon.startDate && now.isBefore(dayjs(coupon.startDate))) {
            return 'Upcoming';
        }

        if (coupon.endDate && now.isAfter(dayjs(coupon.endDate))) {
            return 'Expired';
        }

        return 'Active';
    };

    // Search and filter coupons
    const filteredCoupons = coupons.filter((coupon) => {
        const matchesSearch = coupon.code
            ?.toLowerCase()
            .includes(searchText.toLowerCase());

        const matchesStatus =
            statusFilter === 'ALL' ||
            getCouponStatus(coupon) === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // Add coupon
    const handleAdd = () => {
        setSelectedCoupon(null);
        form.resetFields();

        form.setFieldsValue({
            discountType: 'PERCENTAGE',
            applicableTo: 'ALL',
            minimumOrderAmount: 0,
            usageLimitPerCustomer: 1,
            isActive: true,
            autoApply: false,
            weekendsOnly: false,
        });

        setOpen(true);
    };

    // Edit coupon
    const handleEdit = (coupon) => {
        setSelectedCoupon(coupon);

        form.setFieldsValue({
            ...coupon,
            startDate: coupon.startDate ? dayjs(coupon.startDate) : null,
            endDate: coupon.endDate ? dayjs(coupon.endDate) : null,
        });

        setOpen(true);
    };

    // Create or update coupon
    const handleSubmit = async (values) => {
        try {
            const payload = {
                ...values,
                ...(values.code
                    ? { code: values.code.trim().toUpperCase() }
                    : {}),
                startDate: values.startDate
                    ? values.startDate.toISOString()
                    : null,
                endDate: values.endDate
                    ? values.endDate.toISOString()
                    : null,
            };

            if (selectedCoupon) {
                const comparableValue = (field, value) => {
                    if (value === undefined || value === null) return null;
                    if (field === 'startDate' || field === 'endDate') {
                        return dayjs(value).toISOString();
                    }
                    if (
                        field === 'discountValue' ||
                        field === 'minimumOrderAmount' ||
                        field === 'usageLimitPerCustomer' ||
                        field === 'totalUsageLimit'
                    ) {
                        return Number(value);
                    }
                    return value;
                };
                const changedFields = Object.fromEntries(
                    Object.entries(payload).filter(([field, value]) => {
                        if (field === 'code') return false;
                        return (
                            comparableValue(field, value) !==
                            comparableValue(field, selectedCoupon[field])
                        );
                    }),
                );

                if (Object.keys(changedFields).length === 0) {
                    message.info('No coupon changes to save');
                    return;
                }

                await updateCoupon({
                    id: selectedCoupon.id,
                    ...changedFields,
                }).unwrap();

                message.success('Coupon updated successfully');
            } else {
                await createCoupon(payload).unwrap();

                message.success('Coupon created successfully');
            }

            setOpen(false);
            setSelectedCoupon(null);
            form.resetFields();
        } catch (error) {
            message.error(
                error?.data?.message || 'Unable to save coupon'
            );
        }
    };

    // Deactivate coupon
    const handleDeactivate = async (id) => {
        try {
            await deleteCoupon(id).unwrap();

            message.success('Coupon deactivated successfully');
        } catch (error) {
            message.error(
                error?.data?.message || 'Unable to deactivate coupon'
            );
        }
    };

    // Table columns
    const columns = [
        {
            title: 'Coupon Code',
            dataIndex: 'code',
            width: 140,
        },
        {
            title: 'Discount Type',
            dataIndex: 'discountType',
            width: 140,
        },
        {
            title: 'Discount Value',
            width: 120,
            render: (_, record) =>
                record.discountType === 'PERCENTAGE'
                    ? `${record.discountValue}%`
                    : record.discountType === 'FREE_SHIPPING'
                        ? 'Free Shipping'
                        : `₹${record.discountValue}`,
        },
        {
            title: 'Minimum Order',
            dataIndex: 'minimumOrderAmount',
            width: 120,
            render: (value) => `₹${value}`,
        },
        {
            title: 'Applicable To',
            dataIndex: 'applicableTo',
            width: 130,
        },
        {
            title: 'Usage Limit',
            dataIndex: 'usageLimitPerCustomer',
            width: 100,
            render: (value) => `${value} times`,
        },
        {
            title: 'Start Date',
            dataIndex: 'startDate',
            width: 150,
            render: (value) =>
                value ? dayjs(value).format('DD MMM YYYY') : '-',
        },
        {
            title: 'End Date',
            dataIndex: 'endDate',
            width: 150,
            render: (value) =>
                value ? dayjs(value).format('DD MMM YYYY') : 'No expiry',
        },
        {
            title: 'Status',
            width: 110,
            render: (_, record) => {
                const status = getCouponStatus(record);

                const colors = {
                    Active: 'green',
                    Upcoming: 'blue',
                    Expired: 'red',
                    Inactive: 'default',
                };

                return (
                    <Tag color={colors[status]}>
                        {status}
                    </Tag>
                );
            },
        },
        {
            title: 'Actions',
            width: 170,
            fixed: 'right',
            render: (_, record) => (
                <Space>
                    <Button
                        type="link"
                        onClick={() => handleEdit(record)}
                    >
                        Edit
                    </Button>

                    <Popconfirm
                        title="Deactivate this coupon?"
                        description="Customers will no longer be able to use it."
                        onConfirm={() => handleDeactivate(record.id)}
                        okText="Yes"
                        cancelText="No"
                    >
                        <Button
                            type="link"
                            danger
                            disabled={!record.isActive}
                        >
                            Delete
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    if (isLoading) return <Loader />;

    return (
        <div style={{ padding: 4 }}>

            {/* TOP HEADER */}
            <Card
                style={{
                    background: '#141218',
                    border: '1px solid #302b35',
                    borderRadius: 12,
                    marginBottom: 20,
                }}
                bodyStyle={{ padding: 18 }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                    }}
                >
                    <div
                        style={{
                            background: '#e91e63',
                            color: '#fff',
                            width: 46,
                            height: 46,
                            borderRadius: 10,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 25,
                        }}
                    >
                        <PercentageOutlined />
                    </div>

                    <div>
                        <h2
                            style={{
                                color: '#fff',
                                margin: 0,
                                fontSize: 21,
                            }}
                        >
                            Coupons
                        </h2>

                        <p
                            style={{
                                color: '#aaa',
                                margin: 0,
                                fontSize: 12,
                            }}
                        >
                            Create and manage discount coupons for your store
                        </p>
                    </div>
                </div>
            </Card>

            {/* SEARCH, FILTER AND ADD COUPON */}
            <Card
                style={{
                    background: '#141218',
                    border: '1px solid #302b35',
                    borderRadius: 12,
                    marginBottom: 20,
                }}
                bodyStyle={{ padding: 16 }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                    }}
                >
                    <Input
                        prefix={
                            <SearchOutlined
                                style={{ color: '#999' }}
                            />
                        }
                        placeholder="Search coupon code..."
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        allowClear
                        style={{ width: 250 }}
                    />

                    <Space>
                        <Select
                            value={statusFilter}
                            onChange={setStatusFilter}
                            style={{ width: 130 }}
                            options={[
                                { value: 'ALL', label: 'All Status' },
                                { value: 'Active', label: 'Active' },
                                { value: 'Upcoming', label: 'Upcoming' },
                                { value: 'Expired', label: 'Expired' },
                                { value: 'Inactive', label: 'Inactive' },
                            ]}
                        />

                        <Button
                            type="primary"
                            icon={<PercentageOutlined />}
                            onClick={handleAdd}
                            style={{
                                background: '#e91e63',
                                borderColor: '#e91e63',
                            }}
                        >
                            Add Coupon
                        </Button>
                    </Space>
                </div>
            </Card>

            {/* COUPON TABLE */}
            <Card
                title="Manage Coupons"
                style={{
                    background: '#141218',
                    border: '1px solid #302b35',
                    borderRadius: 12,
                }}
            >
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={filteredCoupons}
                    loading={isFetching}
                    style={{ marginTop: 10 }}
                    tableLayout="fixed"
                    scroll={{ x: 1500 }}
                    pagination={{
                        pageSize: 10,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50'],
                    }}
                />
            </Card>

            {/* ADD / EDIT COUPON MODAL */}
            <Modal
                title={selectedCoupon ? 'Edit Coupon' : 'Add Coupon'}
                open={open}
                onCancel={() => {
                    setOpen(false);
                    setSelectedCoupon(null);
                    form.resetFields();
                }}
                onOk={() => form.submit()}
                confirmLoading={isCreating || isUpdating}
                okText={selectedCoupon ? 'Update' : 'Create'}
                destroyOnHidden
                width={650}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleSubmit}
                >
                    <Form.Item
                        name="code"
                        label="Coupon Code"
                        rules={[
                            {
                                required: !selectedCoupon,
                                message: 'Enter coupon code',
                            },
                        ]}
                    >
                        <Input
                            placeholder="Example: WEEKEND50"
                            disabled={!!selectedCoupon}
                            style={{ textTransform: 'uppercase' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="discountType"
                        label="Discount Type"
                        rules={[{ required: !selectedCoupon }]}
                    >
                        <Select
                            options={[
                                { value: 'PERCENTAGE', label: 'Percentage' },
                                { value: 'FIXED_AMOUNT', label: 'Fixed Amount' },
                                { value: 'FREE_SHIPPING', label: 'Free Shipping' },
                            ]}
                        />
                    </Form.Item>

                    <Form.Item
                        name="discountValue"
                        label="Discount Value"
                        rules={[{ required: !selectedCoupon }]}
                    >
                        <InputNumber
                            min={0}
                            style={{ width: '100%' }}
                            placeholder="Enter discount value"
                        />
                    </Form.Item>

                    <Form.Item
                        name="minimumOrderAmount"
                        label="Minimum Order Amount"
                        rules={[{ required: !selectedCoupon }]}
                    >
                        <InputNumber
                            min={0}
                            style={{ width: '100%' }}
                            placeholder="Enter minimum order amount"
                        />
                    </Form.Item>

                    <Form.Item
                        name="applicableTo"
                        label="Applicable To"
                        rules={[{ required: !selectedCoupon }]}
                    >
                        <Select
                            options={[
                                { value: 'ALL', label: 'All Customers' },
                                { value: 'FIRST_ORDER', label: 'First Order' },
                                { value: 'CATEGORY', label: 'Category' },
                                { value: 'APP_ONLY', label: 'App Only' },
                                { value: 'CLEARANCE', label: 'Clearance Products' },
                            ]}
                        />
                    </Form.Item>

                    <Form.Item
                        name="applicableCategory"
                        label="Applicable Category"
                    >
                        <Input placeholder="Example: Electronics" />
                    </Form.Item>

                    <Form.Item
                        name="usageLimitPerCustomer"
                        label="Usage Limit Per Customer"
                        rules={[{ required: !selectedCoupon }]}
                    >
                        <InputNumber
                            min={1}
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="totalUsageLimit"
                        label="Total Usage Limit"
                    >
                        <InputNumber
                            min={1}
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="startDate"
                        label="Starting Date"
                    >
                        <DatePicker
                            showTime
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="endDate"
                        label="Ending Date"
                    >
                        <DatePicker
                            showTime
                            style={{ width: '100%' }}
                        />
                    </Form.Item>

                    <Form.Item
                        name="isActive"
                        label="Active"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>

                    <Form.Item
                        name="autoApply"
                        label="Automatically Apply"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>

                    <Form.Item
                        name="weekendsOnly"
                        label="Weekends Only"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}

export default ManageCoupons;
