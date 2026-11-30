import { Alert, App, Button, Card, Descriptions, Form, Input, Space, Tag } from 'antd';
import { useApplyForShopMutation, useGetMySellerProfileQuery, useUpdateMySellerProfileMutation } from '../features/seller/sellerApi';
import { PageHeader, ApiErrorAlert } from '../components/ui';

const STATUS_COLOR: Record<string, string> = {
  PENDING: 'gold',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'volcano',
  CLOSED: 'default',
};

const STATUS_TEXT: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt - đang bán hàng',
  REJECTED: 'Bị từ chối',
  SUSPENDED: 'Tạm khóa',
  CLOSED: 'Đã đóng',
};

// Trang mở shop cho người bán (sider "Mở shop bán hàng").
// Chưa có đơn -> form đăng ký; có đơn PENDING/REJECTED -> sửa + nộp lại;
// APPROVED -> hiển thị thông tin shop.
export function SellerApplyPage() {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const meQ = useGetMySellerProfileQuery();
  const [apply, applyState] = useApplyForShopMutation();
  const [update, updateState] = useUpdateMySellerProfileMutation();

  const profile = meQ.data;
  const notFound = (meQ.error as { status?: number } | undefined)?.status === 404;
  const err =
    (meQ.error as { message?: string } | undefined)?.message ??
    (applyState.error as { message?: string } | undefined)?.message ??
    (updateState.error as { message?: string } | undefined)?.message;
  const busy = applyState.isLoading || updateState.isLoading;

  const onApply = async (v: { shopName: string; phone?: string; address?: string; taxId?: string }) => {
    try {
      await apply(v).unwrap();
      message.success('Đã gửi đơn mở shop - chờ quản trị duyệt');
    } catch {
      message.error('Gửi đơn thất bại');
    }
  };

  const onUpdate = async (v: { shopName?: string; phone?: string; address?: string; taxId?: string }) => {
    try {
      await update(v).unwrap();
      message.success('Đã cập nhật hồ sơ shop');
    } catch {
      message.error('Cập nhật thất bại');
    }
  };

  return (
    <div>
      <PageHeader title="Mở shop bán hàng" subTitle="Đăng ký mở shop trên sàn - quản trị duyệt mới bán được hàng" />
      <ApiErrorAlert message={meQ.isError && !notFound ? (err ?? null) : null} />
      {meQ.isLoading ? (
        <Card loading />
      ) : profile ? (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Card size="small" title="Trạng thái hồ sơ">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Shop">{profile.shopName}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={STATUS_COLOR[profile.status] ?? 'default'}>
                  {STATUS_TEXT[profile.status] ?? profile.status}
                </Tag>
              </Descriptions.Item>
              {profile.rejectReason && (
                <Descriptions.Item label="Lý do từ chối / khóa">{profile.rejectReason}</Descriptions.Item>
              )}
              {profile.approvedBy && (
                <Descriptions.Item label="Người duyệt">{profile.approvedBy}</Descriptions.Item>
              )}
            </Descriptions>
          </Card>
          {(profile.status === 'PENDING' || profile.status === 'REJECTED') && (
            <Card size="small" title={profile.status === 'REJECTED' ? 'Sửa đơn và nộp lại' : 'Cập nhật hồ sơ'}>
              <ApiErrorAlert message={err ?? null} />
              <Form
                layout="vertical"
                initialValues={profile}
                onFinish={onUpdate}
                style={{ maxWidth: 520 }}
              >
                <Form.Item name="shopName" label="Tên shop" rules={[{ required: true, message: 'Nhập tên shop' }]}>
                  <Input placeholder="Tên shop hiển thị trên sàn" />
                </Form.Item>
                <Form.Item name="phone" label="Số điện thoại">
                  <Input placeholder="09xxxxxxxx" />
                </Form.Item>
                <Form.Item name="address" label="Địa chỉ lấy hàng">
                  <Input.TextArea rows={2} placeholder="Địa chỉ kho / lấy hàng" />
                </Form.Item>
                <Form.Item name="taxId" label="Mã số thuế (nếu có)">
                  <Input placeholder="MST cá nhân / doanh nghiệp" />
                </Form.Item>
                <Form.Item>
                  <Button type="primary" htmlType="submit" loading={busy}>
                    {profile.status === 'REJECTED' ? 'Sửa và nộp lại' : 'Cập nhật'}
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          )}
          {profile.status === 'APPROVED' && (
            <Alert type="success" showIcon message="Shop đã được duyệt" description="Bạn có thể đăng sản phẩm và bán hàng trên sàn." />
          )}
        </Space>
      ) : (
        <Card size="small" title="Đăng ký mở shop">
          <ApiErrorAlert message={err ?? null} />
          <Form layout="vertical" form={form} onFinish={onApply} style={{ maxWidth: 520 }}>
            <Form.Item name="shopName" label="Tên shop" rules={[{ required: true, message: 'Nhập tên shop' }]}>
              <Input placeholder="Tên shop hiển thị trên sàn" />
            </Form.Item>
            <Form.Item name="phone" label="Số điện thoại">
              <Input placeholder="09xxxxxxxx" />
            </Form.Item>
            <Form.Item name="address" label="Địa chỉ lấy hàng">
              <Input.TextArea rows={2} placeholder="Địa chỉ kho / lấy hàng" />
            </Form.Item>
            <Form.Item name="taxId" label="Mã số thuế (nếu có)">
              <Input placeholder="MST cá nhân / doanh nghiệp" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={busy}>
                Gửi đơn mở shop
              </Button>
            </Form.Item>
          </Form>
        </Card>
      )}
    </div>
  );
}

export default SellerApplyPage;
