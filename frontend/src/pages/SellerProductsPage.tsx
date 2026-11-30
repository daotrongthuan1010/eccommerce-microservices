import { useState } from 'react';
import { App, Button, Card, Form, Input, Modal, Select, Space, TreeSelect, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { useAppSelector } from '../app/hooks';
import {
  useCreateProductDraftMutation,
  useDeleteProductDraftMutation,
  useListAdminProductsQuery,
  useListMyProductsQuery,
  useSubmitForApprovalMutation,
  useUpdateProductDraftMutation,
  useUploadProductMediaFileMutation,
  type Product,
} from '../features/product/productApi';
import {
  useGetCategoryTreeQuery,
  useListBrandsQuery,
  type CategoryTreeNode,
} from '../features/catalog/catalogApi';
import { PageHeader, DataTable, ApiErrorAlert } from '../components/ui';

interface ShopTreeNode {
  value: string;
  title: string;
  children?: ShopTreeNode[];
}

function treeToSelect(nodes: CategoryTreeNode[]): ShopTreeNode[] {
  return nodes.map((n) => ({
    value: String(n.id),
    title: `${String(n.name)}${n.status ? ` [${String(n.status)}]` : ''}`,
    children: n.children?.length ? treeToSelect(n.children) : undefined,
  }));
}

// Quản lý sản phẩm (SELLER: hàng của shop mình; ADMIN: toàn sàn + lọc).
// Thêm / sửa (nháp DRAFT) / xóa (nháp chưa xuất bản) / upload ảnh - video chi tiết.
export function SellerProductsPage() {
  const { message, modal } = App.useApp();
  const roles = useAppSelector((s) => s.auth.roles);
  const subject = useAppSelector((s) => s.auth.subject);
  const isAdmin = roles.includes('ADMIN');
  const [page, setPage] = useState(0);
  const [sellerFilter, setSellerFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [uploadFor, setUploadFor] = useState<Product | null>(null);
  const [form] = Form.useForm();

  const adminQ = useListAdminProductsQuery(
    { page, size: 20, sellerId: sellerFilter || undefined },
    { skip: !isAdmin },
  );
  const mineQ = useListMyProductsQuery({ page, size: 20 }, { skip: isAdmin });
  const listQ = isAdmin ? adminQ : mineQ;
  const treeQ = useGetCategoryTreeQuery();
  const brandsQ = useListBrandsQuery({ page: 0, size: 100 });

  const [create, createState] = useCreateProductDraftMutation();
  const [update, updateState] = useUpdateProductDraftMutation();
  const [remove, removeState] = useDeleteProductDraftMutation();
  const [submit, submitState] = useSubmitForApprovalMutation();
  const [upload, uploadState] = useUploadProductMediaFileMutation();

  const err =
    (listQ.error as { message?: string } | undefined)?.message ??
    (createState.error as { message?: string } | undefined)?.message ??
    (updateState.error as { message?: string } | undefined)?.message ??
    (removeState.error as { message?: string } | undefined)?.message ??
    (submitState.error as { message?: string } | undefined)?.message ??
    (uploadState.error as { message?: string } | undefined)?.message;
  const busy = createState.isLoading || updateState.isLoading || removeState.isLoading || submitState.isLoading;

  const items: Product[] = (listQ.data?.data as { content?: Product[] } | undefined)?.content
    ?? (listQ.data as unknown as { content?: Product[] } | undefined)?.content
    ?? [];
  const total = (listQ.data?.data as { totalElements?: number } | undefined)?.totalElements
    ?? (listQ.data as unknown as { totalElements?: number } | undefined)?.totalElements;

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    const rev = (p.currentRevision ?? p.currentrevision ?? {}) as Record<string, unknown>;
    form.setFieldsValue({
      productCode: p.productCode ?? p.code,
      categoryId: p.categoryId,
      brandId: p.brandId,
      manufacturerId: p.manufacturerId,
      name: rev.name ?? p.name,
      shortDescription: rev.shortDescription,
      description: rev.description,
      originCountry: rev.originCountry,
      storageCondition: rev.storageCondition,
      deliveryCondition: rev.deliveryCondition,
      returnPolicy: rev.returnPolicy,
    });
    setModalOpen(true);
  };

  const onFinish = async (v: Record<string, unknown>) => {
    try {
      if (editing) {
        const { productCode: _code, ...body } = v;
        await update({ id: String(editing.id), body }).unwrap();
        message.success('Đã cập nhật sản phẩm');
      } else {
        await create(v).unwrap();
        message.success('Đã tạo nháp sản phẩm');
      }
      setModalOpen(false);
    } catch {
      message.error(editing ? 'Cập nhật thất bại' : 'Tạo thất bại');
    }
  };

  const onSubmit = (p: Product) => {
    const rev = (p.currentRevision ?? {}) as { id?: string };
    const revisionId = rev.id;
    if (!revisionId) {
      message.error('Sản phẩm chưa có revision - không gửi duyệt được');
      return;
    }
    if (!subject) {
      message.error('Không xác định được tài khoản - đăng nhập lại');
      return;
    }
    modal.confirm({
      title: `Gửi duyệt sản phẩm ${String(p.productCode ?? p.id)}?`,
      content: 'Admin duyệt thì hàng mới lên sàn.',
      okText: 'Gửi duyệt',
      cancelText: 'Hủy',
      onOk: async () => {
        const actorId = subject;
        if (!actorId) {
          message.error('Không xác định được tài khoản - đăng nhập lại');
          return;
        }
        try {
          await submit({ productId: String(p.id), revisionId, actorId }).unwrap();
          message.success('Đã gửi duyệt - chờ admin phê duyệt');
        } catch {
          message.error('Gửi duyệt thất bại');
        }
      },
    });
  };
  const onDelete = (p: Product) => {
    modal.confirm({
      title: `Xóa sản phẩm ${String(p.productCode ?? p.id)}?`,
      content: 'Chỉ xóa được nháp chưa xuất bản, chưa có biến thể.',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await remove(String(p.id)).unwrap();
          message.success('Đã xóa sản phẩm');
        } catch {
          message.error('Xóa thất bại');
        }
      },
    });
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quản trị sản phẩm' : 'Sản phẩm của shop'}
        subTitle={isAdmin ? 'Toàn sàn + lọc theo shop' : 'Thêm / sửa / xóa nháp + upload ảnh - video + gửi duyệt lên sàn'}
        extra={
          <Space>
            {isAdmin && (
              <Input
                placeholder="Lọc sellerId (trống = tất cả)"
                value={sellerFilter}
                onChange={(e) => { setSellerFilter(e.target.value); setPage(0); }}
                style={{ width: 280 }}
                allowClear
              />
            )}
            <Button type="primary" onClick={openCreate}>
              Thêm sản phẩm
            </Button>
          </Space>
        }
      />
      <ApiErrorAlert message={err ?? null} />
      <Card size="small">
        <DataTable
          columns={[
            { title: 'Mã SP', dataIndex: 'productCode', key: 'productCode', width: 160 },
            { title: 'Tên', dataIndex: 'name', key: 'name' },
            { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 120 },
            ...(isAdmin ? [{ title: 'Shop', dataIndex: 'sellerId', key: 'sellerId', width: 300 }] : []),
            {
              title: 'Thao tác',
              key: 'action',
              width: 300,
              render: (_: unknown, r: Product) => (
                <Space wrap>
                  <Button size="small" onClick={() => openEdit(r)}>
                    Sửa
                  </Button>
                  <Button size="small" onClick={() => setUploadFor(r)}>
                    Upload ảnh / video
                  </Button>
                  {String(r.status) === 'DRAFT' && (
                    <Button size="small" type="primary" loading={busy} onClick={() => onSubmit(r)}>
                      Gửi duyệt
                    </Button>
                  )}
                  <Button size="small" danger loading={busy} onClick={() => onDelete(r)}>
                    Xóa
                  </Button>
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

      <Modal
        title={editing ? 'Sửa sản phẩm (nháp DRAFT)' : 'Thêm sản phẩm'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={640}
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          {!editing && (
            <Form.Item name="productCode" label="Mã sản phẩm" rules={[{ required: true, message: 'Nhập mã SP' }]}>
              <Input placeholder="VD: IPHONE-17" />
            </Form.Item>
          )}
          <Form.Item name="categoryId" label="Danh mục" rules={[{ required: true, message: 'Chọn danh mục' }]}>
            <TreeSelect
              placeholder="Chọn danh mục"
              treeData={treeToSelect(treeQ.data?.data ?? [])}
              loading={treeQ.isLoading}
              showSearch
              treeNodeFilterProp="title"
            />
          </Form.Item>
          <Form.Item name="brandId" label="Thương hiệu">
            <Select
              placeholder="Chọn thương hiệu (tùy chọn)"
              allowClear
              loading={brandsQ.isLoading}
              options={(brandsQ.data?.data?.content ?? []).map((b: { id: string; name: string }) => ({
                value: String(b.id),
                label: b.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="name" label="Tên sản phẩm" rules={[{ required: true, message: 'Nhập tên SP' }]}>
            <Input placeholder="Tên hiển thị" />
          </Form.Item>
          <Form.Item name="shortDescription" label="Mô tả ngắn">
            <Input placeholder="Tóm tắt 1 dòng" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả chi tiết">
            <Input.TextArea rows={4} placeholder="Thông tin chi tiết sản phẩm" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} block>
              {editing ? 'Cập nhật' : 'Tạo nháp'}
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Upload ảnh / video - ${String(uploadFor?.productCode ?? '')}`}
        open={!!uploadFor}
        onCancel={() => setUploadFor(null)}
        footer={null}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Upload
            accept="image/*,video/*"
            showUploadList={false}
            beforeUpload={(file) => {
              const rev = (uploadFor?.currentRevision ?? {}) as { id?: string };
              if (!rev.id) {
                message.error('Sản phẩm chưa có revision - không upload được');
                return false;
              }
              upload({
                productId: String(uploadFor?.id),
                revisionId: rev.id,
                file,
              })
                .unwrap()
                .then(() => message.success('Đã upload ảnh / video (lưu qua file-service)'))
                .catch(() => message.error('Upload thất bại'));
              return false;
            }}
          >
            <Button icon={<UploadOutlined />} loading={uploadState.isLoading}>
              Chọn ảnh / video upload
            </Button>
          </Upload>
        </Space>
      </Modal>
    </div>
  );
}

export default SellerProductsPage;
