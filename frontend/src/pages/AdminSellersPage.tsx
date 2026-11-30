import { useState } from 'react';
import { App, Button, Card, Input, Select, Space, Tag } from 'antd';
import {
  useApproveSellerMutation,
  useListSellerApplicationsQuery,
  useRejectSellerMutation,
  useReactivateSellerMutation,
  useSuspendSellerMutation,
  type SellerProfile,
} from '../features/seller/sellerApi';
import { PageHeader, DataTable, ApiErrorAlert, StatusTag } from '../components/ui';

// Admin duyệt đơn mở shop (ADMIN only): lọc theo trạng thái, duyệt / từ chối /
// tạm khóa / kích hoạt lại. Duyệt = gán realm role SELLER trong Keycloak.
export function AdminSellersPage() {
  const { message, modal } = App.useApp();
  const [status, setStatus] = useState<string>('PENDING');
  const [page, setPage] = useState(0);
  const listQ = useListSellerApplicationsQuery({
    status: status || undefined,
    page,
    size: 20,
  });
  const [approve, approveState] = useApproveSellerMutation();
  const [reject, rejectState] = useRejectSellerMutation();
  const [suspend, suspendState] = useSuspendSellerMutation();
  const [reactivate, reactivateState] = useReactivateSellerMutation();

  const err =
    (listQ.error as { message?: string } | undefined)?.message ??
    (approveState.error as { message?: string } | undefined)?.message ??
    (rejectState.error as { message?: string } | undefined)?.message ??
    (suspendState.error as { message?: string } | undefined)?.message ??
    (reactivateState.error as { message?: string } | undefined)?.message;
  const busy =
    approveState.isLoading || rejectState.isLoading || suspendState.isLoading || reactivateState.isLoading;

  const askReason = (title: string, onOk: (reason: string) => void) => {
    let reason = '';
    modal.confirm({
      title,
      content: <Input.TextArea rows={3} placeholder="Lý do (hiện cho người bán)" onChange={(e) => { reason = e.target.value; }} />,
      okText: 'Xác nhận',
      cancelText: 'Hủy',
      onOk: () => onOk(reason),
    });
  };

  const items = listQ.data?.items ?? [];
  const total = listQ.data?.total;

  return (
    <div>
      <PageHeader
        title="Duyệt đơn mở shop"
        subTitle="Đơn PENDING -> duyệt cấp quyền SELLER / từ chối kèm lý do"
        extra={
          <Select
            value={status}
            onChange={(v) => { setStatus(v); setPage(0); }}
            options={[
              { value: 'PENDING', label: 'Chờ duyệt' },
              { value: 'APPROVED', label: 'Đã duyệt' },
              { value: 'REJECTED', label: 'Bị từ chối' },
              { value: 'SUSPENDED', label: 'Tạm khóa' },
              { value: 'CLOSED', label: 'Đã đóng' },
              { value: '', label: 'Tất cả' },
            ]}
            style={{ width: 160 }}
          />
        }
      />
      <ApiErrorAlert message={err ?? null} />
      <Card size="small">
        <DataTable
          columns={[
            { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
            { title: 'Shop', dataIndex: 'shopName', key: 'shopName' },
            { title: 'Chủ shop', dataIndex: 'username', key: 'username', width: 160 },
            { title: 'SĐT', dataIndex: 'phone', key: 'phone', width: 130 },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              key: 'status',
              width: 130,
              render: (v: string) => (v === 'PENDING' ? <Tag color="gold">Chờ duyệt</Tag> : <StatusTag status={v} />),
            },
            {
              title: 'Thao tác',
              key: 'action',
              width: 300,
              render: (_: unknown, r: SellerProfile) => (
                <Space wrap>
                  {r.status === 'PENDING' && (
                    <>
                      <Button
                        type="primary"
                        size="small"
                        loading={busy}
                        onClick={async () => {
                          try {
                            await approve(r.id).unwrap();
                            message.success(`Đã duyệt shop ${r.shopName} - đã cấp quyền SELLER`);
                          } catch {
                            message.error('Duyệt thất bại');
                          }
                        }}
                      >
                        Duyệt
                      </Button>
                      <Button
                        danger
                        size="small"
                        loading={busy}
                        onClick={() => askReason(`Từ chối đơn của ${r.shopName}`, async (reason) => {
                          try {
                            await reject({ id: r.id, reason }).unwrap();
                            message.success('Đã từ chối đơn');
                          } catch {
                            message.error('Từ chối thất bại');
                          }
                        })}
                      >
                        Từ chối
                      </Button>
                    </>
                  )}
                  {r.status === 'APPROVED' && (
                    <Button
                      danger
                      size="small"
                      loading={busy}
                      onClick={() => askReason(`Tạm khóa shop ${r.shopName}`, async (reason) => {
                        try {
                          await suspend({ id: r.id, reason }).unwrap();
                          message.success('Đã tạm khóa shop (thu hồi quyền SELLER)');
                        } catch {
                          message.error('Tạm khóa thất bại');
                        }
                      })}
                    >
                      Tạm khóa
                    </Button>
                  )}
                  {r.status === 'SUSPENDED' && (
                    <Button
                      type="primary"
                      size="small"
                      loading={busy}
                      onClick={async () => {
                        try {
                          await reactivate(r.id).unwrap();
                          message.success('Đã kích hoạt lại shop');
                        } catch {
                          message.error('Kích hoạt lại thất bại');
                        }
                      }}
                    >
                      Kích hoạt lại
                    </Button>
                  )}
                </Space>
              ),
            },
          ]}
          data={items}
          loading={listQ.isLoading}
          total={total}
          page={page}
          onPageChange={setPage}
          rowKey="id"
        />
      </Card>
    </div>
  );
}

export default AdminSellersPage;
