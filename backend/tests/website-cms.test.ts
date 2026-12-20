import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createUserWithSession, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let admin: TestUser;
let owner: TestUser;

beforeAll(async () => {
  await setupTestDb();
  admin = await createUserWithSession('SUPER_ADMIN');
  owner = await createUserWithSession('OWNER');
});

afterAll(async () => {
  await teardownTestDb();
});

describe('website cms and public forms', () => {
  it('allows public contact enquiry submission and admin listing/status update', async () => {
    const submit = await request(app).post('/api/v1/website/contact').send({
      fullName: 'Test User',
      email: 'test@example.com',
      phone: '9999999999',
      enquiryType: 'General Enquiry',
      subject: 'Need details',
      message: 'Please share more details.',
      consent: true,
    });
    expect(submit.status).toBe(201);
    expect(submit.body.data.reference).toMatch(/^ENQ-/);

    const forbidden = await request(app).get('/api/v1/website/admin/contact-enquiries').set('Cookie', owner.cookie);
    expect(forbidden.status).toBe(403);

    const list = await request(app).get('/api/v1/website/admin/contact-enquiries').set('Cookie', admin.cookie);
    expect(list.status).toBe(200);
    const item = list.body.data.find((x: any) => x.reference === submit.body.data.reference);
    expect(item).toBeTruthy();
    const id = String(item.id || item._id);

    const updated = await request(app)
      .patch(`/api/v1/website/admin/contact-enquiries/${id}`)
      .set('Cookie', admin.cookie)
      .send({ status: 'IN_REVIEW' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('IN_REVIEW');
  });

  it('allows public career application submission and admin listing/status update', async () => {
    const submit = await request(app).post('/api/v1/website/careers/apply').send({
      fullName: 'Applicant One',
      email: 'applicant@example.com',
      phone: '8888888888',
      position: 'Field Technician',
      education: 'Diploma',
      experienceLevel: '1-2 years',
      coverLetter: 'I can help.',
      consent: true,
    });
    expect(submit.status).toBe(201);
    expect(submit.body.data.reference).toMatch(/^APP-/);

    const list = await request(app).get('/api/v1/website/admin/job-applications').set('Cookie', admin.cookie);
    expect(list.status).toBe(200);
    const item = list.body.data.find((x: any) => x.reference === submit.body.data.reference);
    expect(item).toBeTruthy();
    const id = String(item.id || item._id);

    const updated = await request(app)
      .patch(`/api/v1/website/admin/job-applications/${id}`)
      .set('Cookie', admin.cookie)
      .send({ status: 'REVIEWING' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('REVIEWING');
  });

  it('enforces admin-only CMS CRUD and exposes only published content publicly', async () => {
    const forbidden = await request(app)
      .post('/api/v1/website/admin/cms/faq')
      .set('Cookie', owner.cookie)
      .send({ slug: 'x', title: 'X', status: 'PUBLISHED', data: { answer: 'A' } });
    expect(forbidden.status).toBe(403);

    const createdDraft = await request(app)
      .post('/api/v1/website/admin/cms/faq')
      .set('Cookie', admin.cookie)
      .send({ slug: 'draft-faq', title: 'Draft FAQ', status: 'DRAFT', data: { answer: 'Hidden' } });
    expect(createdDraft.status).toBe(200);

    const publicDraft = await request(app).get('/api/v1/website/public/faq/draft-faq');
    expect(publicDraft.status).toBe(404);

    const createdPublished = await request(app)
      .post('/api/v1/website/admin/cms/faq')
      .set('Cookie', admin.cookie)
      .send({ slug: 'published-faq', title: 'Published FAQ', status: 'PUBLISHED', order: 1, data: { answer: 'Visible answer', category: 'General' } });
    expect(createdPublished.status).toBe(200);

    const publicList = await request(app).get('/api/v1/website/public/faq');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.some((x: any) => x.slug === 'published-faq')).toBe(true);
    expect(publicList.body.data.some((x: any) => x.slug === 'draft-faq')).toBe(false);

    const publicOne = await request(app).get('/api/v1/website/public/faq/published-faq');
    expect(publicOne.status).toBe(200);
    expect(publicOne.body.data.title).toBe('Published FAQ');

    const adminList = await request(app).get('/api/v1/website/admin/cms/faq').set('Cookie', admin.cookie);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.some((x: any) => x.slug === 'draft-faq')).toBe(true);

    const publishedId = String(createdPublished.body.data.id || createdPublished.body.data._id);
    const updated = await request(app)
      .patch(`/api/v1/website/admin/cms/faq/${publishedId}`)
      .set('Cookie', admin.cookie)
      .send({ title: 'Published FAQ Updated', status: 'PUBLISHED', data: { answer: 'Updated answer' } });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Published FAQ Updated');

    const draftId = String(createdDraft.body.data.id || createdDraft.body.data._id);
    const removed = await request(app)
      .delete(`/api/v1/website/admin/cms/faq/${draftId}`)
      .set('Cookie', admin.cookie);
    expect(removed.status).toBe(200);
  });

  it('supports media upload/list/delete for admin and serves uploaded public file', async () => {
    const pngBase64 = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,248,15,0,0,1,1,0,5,0,250,175,0,0,0,0,73,69,78,68,174,66,96,130]).toString('base64');
    const upload = await request(app)
      .post('/api/v1/website/admin/media')
      .set('Cookie', admin.cookie)
      .send({ fileName: 'test.png', mimeType: 'image/png', dataBase64: pngBase64, visibility: 'PUBLIC', altText: 'test' });
    expect(upload.status).toBe(201);
    expect(String(upload.body.data.url || '')).toContain('/uploads/public/');

    const fileRes = await request(app).get(String(upload.body.data.url));
    expect(fileRes.status).toBe(200);

    const list = await request(app).get('/api/v1/website/admin/media').set('Cookie', admin.cookie);
    expect(list.status).toBe(200);
    const mediaId = String(upload.body.data.id || upload.body.data._id);
    expect(list.body.data.some((x: any) => String(x.id || x._id) === mediaId)).toBe(true);

    const del = await request(app).delete(`/api/v1/website/admin/media/${mediaId}`).set('Cookie', admin.cookie);
    expect(del.status).toBe(200);
  });
});
