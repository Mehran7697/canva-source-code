import { requireStudioUser } from "@/lib/server/panel-access";
import { clientIp, HttpError, json, rateLimit, route } from "@/lib/server/http";
import { listUploads, MAX_UPLOAD_BYTES, saveUpload, UploadError } from "@/lib/server/uploads";

export const GET = route(async () => {
  const user = await requireStudioUser();
  return json({ uploads: await listUploads(user.id) });
});

export const POST = route(async (request) => {
  const user = await requireStudioUser();
  rateLimit(`upload:${user.id}:${clientIp(request)}`, 60, 10 * 60 * 1000);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    throw new HttpError(413, "حجم فایل بیشتر از ۱۰ مگابایت است");
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "فرمت فایل ارسالی معتبر نیست");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "فایلی ارسال نشده است");
  try {
    const upload = await saveUpload(user.id, file.name, new Uint8Array(await file.arrayBuffer()));
    return json({ upload }, 201);
  } catch (err) {
    if (err instanceof UploadError) throw new HttpError(400, err.message);
    throw err;
  }
});
