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

// Admin duyet don mo shop (ADMIN only): loc theo status, duyet / tu choi /
// tam khoa / kich hoat lai. Duyet = gan realm role SELLER trong Keycloak.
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
      content: <Input.TextArea rows={3} placeholder="Ly do (hien cho nguoi ban)" onChange={(e) => { reason = e.target.value; }} />,
      okText: 'Xac nhan',
      cancelText: 'Huy',
      onOk: () => onOk(reason),
    });
  };

  const items = listQ.data?.items ?? [];
  const total = listQ.data?.total;

  return (
    <div>
      <PageHeader
        title="Duyet don mo shop"
        subTitle="Don PENDING -> duyet cap quyen SELLER / tu choi kem ly do"
        extra={
          <Select
            value={status}
            onChange={(v) => { setStatus(v); setPage(0); }}
            options={[
              { value: 'PENDING', label: 'Cho duyet' },
              { value: 'APPROVED', label: 'Da duyet' },
              { value: 'REJECTED', label: 'Bi tu choi' },
              { value: 'SUSPENDED', label: 'Tam khoa' },
              { value: 'CLOSED', label: 'Da dong' },
              { value: '', label: 'Tat ca' },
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
            { title: 'Chu shop', dataIndex: 'username', key: 'username', width: 160 },
            { title: 'SĐT', dataIndex: 'phone', key: 'phone', width: 130 },
            {
              title: 'Trang thai',
              dataIndex: 'status',
              key: 'status',
              width: 130,
              render: (v: string) => (v === 'PENDING' ? <Tag color="gold">Cho duyet</Tag> : <StatusTag status={v} />),
            },
            {
              title: 'Thao tac',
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
                            message.success(`Da duyet shop ${r.shopName} - da cap quyen SELLER`);
                          } catch {
                            message.error('Duyet that bai');
                          }
                        }}
                      >
                        Duyet
                      </Button>
                      <Button
                        danger
                        size="small"
                        loading={busy}
                        onClick={() => askReason(`Tu choi don cua ${r.shopName}`, async (reason) => {
                          try {
                            await reject({ id: r.id, reason }).unwrap();
                            message.success('Da tu choi don');
                          } catch {
                            message.error('Tu choi that bai');
                          }
                        })}
                      >
                        Tu choi
                      </Button>
                    </>
                  )}
                  {r.status === 'APPROVED' && (
                    <Button
                      danger
                      size="small"
                      loading={busy}
                      onClick={() => askReason(`Tam khoa shop ${r.shopName}`, async (reason) => {
                        try {
                          await suspend({ id: r.id, reason }).unwrap();
                          message.success('Da tam khoa shop (thu hoi quyen SELLER)');
                        } catch {
                          message.error('Tam khoa that bai');
                        }
                      })}
                    >
                      Tam khoa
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
                          message.success('Da kich hoat lai shop');
                        } catch {
                          message.error('Kich hoat lai that bai');
                        }
                      }}
                    >
                      Kich hoat lai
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
