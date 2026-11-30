import { useState } from 'react';
import { App, Button, Card, Form, Input, Modal, Select, Space, TreeSelect, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { useAppSelector } from '../app/hooks';
import {
  useCreateProductDraftMutation,
  useDeleteProductDraftMutation,
  useListAdminProductsQuery,
  useListMyProductsQuery,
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

// Quan ly san pham (SELLER: hang cua shop minh; ADMIN: toan san + loc).
// Them / sua (nhap DRAFT) / xoa (nhap chua xuat ban) / upload anh chi tiet.
export function SellerProductsPage() {
  const { message, modal } = App.useApp();
  const roles = useAppSelector((s) => s.auth.roles);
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
  const [upload, uploadState] = useUploadProductMediaFileMutation();

  const err =
    (listQ.error as { message?: string } | undefined)?.message ??
    (createState.error as { message?: string } | undefined)?.message ??
    (updateState.error as { message?: string } | undefined)?.message ??
    (removeState.error as { message?: string } | undefined)?.message ??
    (uploadState.error as { message?: string } | undefined)?.message;
  const busy = createState.isLoading || updateState.isLoading || removeState.isLoading;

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
        message.success('Da cap nhat san pham');
      } else {
        await create(v).unwrap();
        message.success('Da tao nhap san pham');
      }
      setModalOpen(false);
    } catch {
      message.error(editing ? 'Cap nhat that bai' : 'Tao that bai');
    }
  };

  const onDelete = (p: Product) => {
    modal.confirm({
      title: `Xoa san pham ${String(p.productCode ?? p.id)}?`,
      content: 'Chi xoa duoc nhap chua xuat ban, chua co bien the.',
      okText: 'Xoa',
      okType: 'danger',
      cancelText: 'Huy',
      onOk: async () => {
        try {
          await remove(String(p.id)).unwrap();
          message.success('Da xoa san pham');
        } catch {
          message.error('Xoa that bai');
        }
      },
    });
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Quan tri san pham' : 'San pham cua shop'}
        subTitle={isAdmin ? 'Toan san + loc theo shop' : 'Them / sua / xoa nhap + upload anh chi tiet'}
        extra={
          <Space>
            {isAdmin && (
              <Input
                placeholder="Loc sellerId (trong = tat ca)"
                value={sellerFilter}
                onChange={(e) => { setSellerFilter(e.target.value); setPage(0); }}
                style={{ width: 280 }}
                allowClear
              />
            )}
            <Button type="primary" onClick={openCreate}>
              Them san pham
            </Button>
          </Space>
        }
      />
      <ApiErrorAlert message={err ?? null} />
      <Card size="small">
        <DataTable
          columns={[
            { title: 'Ma SP', dataIndex: 'productCode', key: 'productCode', width: 160 },
            { title: 'Ten', dataIndex: 'name', key: 'name' },
            { title: 'Trang thai', dataIndex: 'status', key: 'status', width: 120 },
            ...(isAdmin ? [{ title: 'Shop', dataIndex: 'sellerId', key: 'sellerId', width: 300 }] : []),
            {
              title: 'Thao tac',
              key: 'action',
              width: 260,
              render: (_: unknown, r: Product) => (
                <Space wrap>
                  <Button size="small" onClick={() => openEdit(r)}>
                    Sua
                  </Button>
                  <Button size="small" onClick={() => setUploadFor(r)}>
                    Upload anh
                  </Button>
                  <Button size="small" danger loading={busy} onClick={() => onDelete(r)}>
                    Xoa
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
        title={editing ? 'Sua san pham (nhap DRAFT)' : 'Them san pham'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={640}
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          {!editing && (
            <Form.Item name="productCode" label="Ma san pham" rules={[{ required: true, message: 'Nhap ma SP' }]}>
              <Input placeholder="VD: IPHONE-17" />
            </Form.Item>
          )}
          <Form.Item name="categoryId" label="Danh muc" rules={[{ required: true, message: 'Chon danh muc' }]}>
            <TreeSelect
              placeholder="Chon danh muc"
              treeData={treeToSelect(treeQ.data?.data ?? [])}
              loading={treeQ.isLoading}
              showSearch
              treeNodeFilterProp="title"
            />
          </Form.Item>
          <Form.Item name="brandId" label="Thuong hieu">
            <Select
              placeholder="Chon thuong hieu (tuy chon)"
              allowClear
              loading={brandsQ.isLoading}
              options={(brandsQ.data?.data?.content ?? []).map((b: { id: string; name: string }) => ({
                value: String(b.id),
                label: b.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="name" label="Ten san pham" rules={[{ required: true, message: 'Nhap ten SP' }]}>
            <Input placeholder="Ten hien thi" />
          </Form.Item>
          <Form.Item name="shortDescription" label="Mo ta ngan">
            <Input placeholder="Tom tat 1 dong" />
          </Form.Item>
          <Form.Item name="description" label="Mo ta chi tiet">
            <Input.TextArea rows={4} placeholder="Thong tin chi tiet san pham" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} block>
              {editing ? 'Cap nhat' : 'Tao nhap'}
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Upload anh - ${String(uploadFor?.productCode ?? '')}`}
        open={!!uploadFor}
        onCancel={() => setUploadFor(null)}
        footer={null}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(file) => {
              const rev = (uploadFor?.currentRevision ?? {}) as { id?: string };
              if (!rev.id) {
                message.error('San pham chua co revision - khong upload duoc');
                return false;
              }
              upload({
                productId: String(uploadFor?.id),
                revisionId: rev.id,
                file,
              })
                .unwrap()
                .then(() => message.success('Da upload anh'))
                .catch(() => message.error('Upload that bai'));
              return false;
            }}
          >
            <Button icon={<UploadOutlined />} loading={uploadState.isLoading}>
              Chon anh upload
            </Button>
          </Upload>
        </Space>
      </Modal>
    </div>
  );
}

export default SellerProductsPage;
