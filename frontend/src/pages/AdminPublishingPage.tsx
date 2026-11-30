import { useState } from 'react';
import { Link } from 'react-router-dom';
import { App, Button, Card, Input, Select, Space, Tag } from 'antd';
import { useAppSelector } from '../app/hooks';
import {
  useApprovePublicationMutation,
  useListPublicationApprovalsQuery,
  useRejectPublicationMutation,
} from '../features/product/productApi';
import { PageHeader, DataTable, ApiErrorAlert } from '../components/ui';

// Admin duyệt xuất bản sản phẩm lên sàn (ADMIN only).
// Seller gửi duyệt ở /seller/products (nút "Gửi duyệt") -> đơn PENDING vào đây;
// Duyệt = hàng ACTIVE lên sàn, Từ chối kèm lý do = seller sửa và gửi lại.
export function AdminPublishingPage() {
  const { message, modal } = App.useApp();
  const subject = useAppSelector((s) => s.auth.subject);
  const [status, setStatus] = useState<string>('PENDING');
  const listQ = useListPublicationApprovalsQuery(status || undefined);
  const [approve, approveState] = useApprovePublicationMutation();
  const [reject, rejectState] = useRejectPublicationMutation();

  const err =
    (listQ.error as { message?: string } | undefined)?.message ??
    (approveState.error as { message?: string } | undefined)?.message ??
    (rejectState.error as { message?: string } | undefined)?.message;
  const busy = approveState.isLoading || rejectState.isLoading;

  const askReason = (title: string, onOk: (reason: string) => void) => {
    let reason = '';
    modal.confirm({
      title,
      content: <Input.TextArea rows={3} placeholder="Lý do từ chối (hiện cho người bán)" onChange={(e) => { reason = e.target.value; }} />,
      okText: 'Xác nhận',
      cancelText: 'Hủy',
      onOk: () => onOk(reason),
    });
  };

  const items: Record<string, unknown>[] =
    (listQ.data?.data as unknown as Record<string, unknown>[] | undefined) ?? [];

  return (
    <div>
      <PageHeader
        title="Duyệt sản phẩm lên sàn"
        subTitle="Đơn seller gửi duyệt -> Duyệt cho lên sàn / Từ chối kèm lý do"
        extra={
          <Space>
            <Select
              value={status}
              onChange={setStatus}
              options={[
                { value: 'PENDING', label: 'Chờ duyệt' },
                { value: 'APPROVED', label: 'Đã duyệt' },
                { value: 'REJECTED', label: 'Đã từ chối' },
                { value: '', label: 'Tất cả' },
              ]}
              style={{ width: 150 }}
            />
            <Link to="/seller/products">
              <Button>Quản trị sản phẩm</Button>
            </Link>
          </Space>
        }
      />
      <ApiErrorAlert message={err ?? null} />
      <Card size="small">
        <DataTable
          columns={[
            { title: 'Mã SP', dataIndex: 'productCode', key: 'productCode', width: 160 },
            { title: 'Tên bản duyệt', dataIndex: 'revisionName', key: 'revisionName' },
            { title: 'Shop', dataIndex: 'sellerId', key: 'sellerId', width: 300 },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              key: 'status',
              width: 130,
              render: (v: string) => (v === 'PENDING' ? <Tag color="gold">Chờ duyệt</Tag> : <Tag>{v}</Tag>),
            },
            {
              title: 'Thao tác',
              key: 'action',
              width: 260,
              render: (_: unknown, r: Record<string, unknown>) => (
                <Space wrap>
                  {String(r.status) === 'PENDING' && (
                    <>
                      <Button
                        type="primary"
                        size="small"
                        loading={busy}
                        onClick={async () => {
                          if (!subject) {
                            message.error('Không xác định được tài khoản - đăng nhập lại');
                            return;
                          }
                          try {
                            await approve({ approvalId: String(r.id), actorId: subject }).unwrap();
                            message.success(`Đã duyệt ${String(r.productCode)} lên sàn`);
                          } catch {
                            message.error('Duyệt thất bại');
                          }
                        }}
                      >
                        Duyệt lên sàn
                      </Button>
                      <Button
                        danger
                        size="small"
                        loading={busy}
                        onClick={() => {
                          if (!subject) {
                            message.error('Không xác định được tài khoản - đăng nhập lại');
                            return;
                          }
                          askReason(`Từ chối duyệt ${String(r.productCode)}`, async (reason) => {
                            try {
                              await reject({ approvalId: String(r.id), actorId: subject, reason }).unwrap();
                              message.success('Đã từ chối');
                            } catch {
                              message.error('Từ chối thất bại');
                            }
                          });
                        }}
                      >
                        Từ chối
                      </Button>
                    </>
                  )}
                </Space>
              ),
            },
          ]}
          data={items}
          loading={listQ.isLoading}
          rowKey="id"
        />
      </Card>
    </div>
  );
}

export default AdminPublishingPage;
