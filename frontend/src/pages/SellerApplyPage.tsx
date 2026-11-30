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
  PENDING: 'Cho duyet',
  APPROVED: 'Da duyet - dang ban hang',
  REJECTED: 'Bi tu choi',
  SUSPENDED: 'Tam khoa',
  CLOSED: 'Da dong',
};

// Trang mo shop cho nguoi ban (sider "Mo shop ban hang").
// Chua co don -> form dang ky; co don PENDING/REJECTED -> sua + nop lai;
// APPROVED -> hien thi thong tin shop.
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
      message.success('Da gui don mo shop - cho quan tri duyet');
    } catch {
      message.error('Gui don that bai');
    }
  };

  const onUpdate = async (v: { shopName?: string; phone?: string; address?: string; taxId?: string }) => {
    try {
      await update(v).unwrap();
      message.success('Da cap nhat ho so shop');
    } catch {
      message.error('Cap nhat that bai');
    }
  };

  return (
    <div>
      <PageHeader title="Mo shop ban hang" subTitle="Dang ky mo shop tren san - quan tri duyet moi ban duoc hang" />
      <ApiErrorAlert message={meQ.isError && !notFound ? (err ?? null) : null} />
      {meQ.isLoading ? (
        <Card loading />
      ) : profile ? (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Card size="small" title="Trang thai ho so">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Shop">{profile.shopName}</Descriptions.Item>
              <Descriptions.Item label="Trang thai">
                <Tag color={STATUS_COLOR[profile.status] ?? 'default'}>
                  {STATUS_TEXT[profile.status] ?? profile.status}
                </Tag>
              </Descriptions.Item>
              {profile.rejectReason && (
                <Descriptions.Item label="Ly do tu choi / khoa">{profile.rejectReason}</Descriptions.Item>
              )}
              {profile.approvedBy && (
                <Descriptions.Item label="Nguoi duyet">{profile.approvedBy}</Descriptions.Item>
              )}
            </Descriptions>
          </Card>
          {(profile.status === 'PENDING' || profile.status === 'REJECTED') && (
            <Card size="small" title={profile.status === 'REJECTED' ? 'Sua don va nop lai' : 'Cap nhat ho so'}>
              <ApiErrorAlert message={err ?? null} />
              <Form
                layout="vertical"
                initialValues={profile}
                onFinish={onUpdate}
                style={{ maxWidth: 520 }}
              >
                <Form.Item name="shopName" label="Ten shop" rules={[{ required: true, message: 'Nhap ten shop' }]}>
                  <Input placeholder="Ten shop hien thi tren san" />
                </Form.Item>
                <Form.Item name="phone" label="So dien thoai">
                  <Input placeholder="09xxxxxxxx" />
                </Form.Item>
                <Form.Item name="address" label="Dia chi lay hang">
                  <Input.TextArea rows={2} placeholder="Dia chi kho / lay hang" />
                </Form.Item>
                <Form.Item name="taxId" label="Ma so thue (neu co)">
                  <Input placeholder="MST ca nhan / doanh nghiep" />
                </Form.Item>
                <Form.Item>
                  <Button type="primary" htmlType="submit" loading={busy}>
                    {profile.status === 'REJECTED' ? 'Sua va nop lai' : 'Cap nhat'}
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          )}
          {profile.status === 'APPROVED' && (
            <Alert type="success" showIcon message="Shop da duoc duyet" description="Ban co the dang san pham va ban hang tren san." />
          )}
        </Space>
      ) : (
        <Card size="small" title="Dang ky mo shop">
          <ApiErrorAlert message={err ?? null} />
          <Form layout="vertical" form={form} onFinish={onApply} style={{ maxWidth: 520 }}>
            <Form.Item name="shopName" label="Ten shop" rules={[{ required: true, message: 'Nhap ten shop' }]}>
              <Input placeholder="Ten shop hien thi tren san" />
            </Form.Item>
            <Form.Item name="phone" label="So dien thoai">
              <Input placeholder="09xxxxxxxx" />
            </Form.Item>
            <Form.Item name="address" label="Dia chi lay hang">
              <Input.TextArea rows={2} placeholder="Dia chi kho / lay hang" />
            </Form.Item>
            <Form.Item name="taxId" label="Ma so thue (neu co)">
              <Input placeholder="MST ca nhan / doanh nghiep" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={busy}>
                Gui don mo shop
              </Button>
            </Form.Item>
          </Form>
        </Card>
      )}
    </div>
  );
}

export default SellerApplyPage;
