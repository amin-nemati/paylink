import { transaction } from "../server/db.ts";
import { linkUnassignedTicketReferences, supportedCategoryKeys, type Ticket } from "../server/support.ts";

const tickets: [number, Ticket["category"], string, string, string][] = [
  [0, "links", "نمایش نام فروشگاه در صفحه پرداخت", "نام نمایشی فروشگاه را تغییر دادم اما مشتری هنوز نام قبلی را می‌بیند. چطور بررسی کنم؟", "ابتدا نام را در تنظیمات کسب‌وکار بررسی کنید. سپس پیش‌نمایش همان لینک را در یک پنجره خصوصی باز کنید و بگویید چه نامی نمایش داده می‌شود."],
  [1, "transactions", "پیگیری یک پرداخت ناموفق", "مشتری می‌گوید پرداخت را انجام داده اما تلاش در پنل ناموفق است. از کجا نتیجه را بررسی کنم؟", "جزئیات تلاش را در تراکنش‌ها باز کنید. کد رهگیری فقط برای تلاش موفق نمایش داده می‌شود. اگر لینک معتبر است، مشتری می‌تواند دوباره تلاش کند."],
  [2, "settlements", "علت تفاوت موجودی و مجموع فروش", "جمع تراکنش‌های موفق با موجودی قابل تسویه یکی نیست. کدام عدد ملاک درخواست تسویه است؟", "برای ثبت درخواست، موجودی قابل تسویه را ملاک قرار دهید. مبلغ درخواست‌های در انتظار از موجودی قابل درخواست کنار گذاشته می‌شود."],
  [3, "account", "خروج از دستگاه قبلی", "روی لپ‌تاپ قدیمی وارد پنل شده‌ام و دیگر به دستگاه دسترسی ندارم. چطور از آن خارج شوم؟", "در بخش امنیت حساب، گزینه پایان دادن به نشست‌های دیگر را بزنید. نشست همین مرورگر برای ادامه کار فعال می‌ماند."],
  [6, "links", "تمدید مهلت لینک ارسال‌شده", "امروز لینک را برای مشتری فرستادم اما تا فردا فرصت پرداخت ندارد. چطور مهلتش را بررسی کنم؟", "جزئیات لینک، زمان پایان اعتبار را نشان می‌دهد. تغییر مهلت پیش‌فرض در تنظیمات فقط روی لینک‌های بعدی اثر دارد."],
  [7, "transactions", "رسید قابل اشتراک برای مشتری", "مشتری بعد از پرداخت صفحه را بسته و رسیدش را می‌خواهد. کجا پیدایش کنم؟", "جزئیات تراکنش موفق را باز کنید و از بخش رسید، کد رهگیری یا آدرس رسید را بردارید."],
  [8, "account", "ویرایش نام صاحب حساب", "نام صاحب حساب اشتباه وارد شده است. آیا می‌توانم آن را از پنل ویرایش کنم؟", "در حساب کاربری، نام صاحب حساب را ویرایش و ذخیره کنید. نامی که مشتری در صفحه پرداخت می‌بیند از تنظیمات کسب‌وکار می‌آید."],
  [9, "settlements", "درخواست تسویه در انتظار بررسی", "درخواست امروز هنوز در انتظار است. برای پیگیری چه اطلاعاتی بفرستم؟", "زمان ثبت و شماره درخواست را از جزئیات تسویه بفرستید تا همان مورد را بررسی کنیم."],
  [10, "links", "لینک پرداخت‌شده دوباره باز می‌شود", "صفحه لینک پس از پرداخت باز می‌شود. آیا مشتری می‌تواند دوباره همین مبلغ را بپردازد؟", "صفحه وضعیت پرداخت‌شده را نشان می‌دهد. لینک یک‌بارپرداخت بعد از موفقیت امکان شروع پرداخت جدید ندارد."],
  [12, "transactions", "تفاوت تراکنش ناموفق و رهاشده", "برای یک لینک دو تلاش می‌بینم که یکی ناموفق و یکی رهاشده است. معنی این دو چیست؟", "ناموفق یعنی تلاش با نتیجه شکست ثبت شده است. رهاشده یعنی تلاش پیش از پایان مهلت خود نتیجه نگرفته است."],
  [14, "links", "بایگانی لینک بعد از لغو", "یک سفارش لغو شده و می‌خواهم لینک از فهرست اصلی کنار برود. سابقه آن را بعداً لازم دارم.", "لینک را لغو و سپس بایگانی کنید. برای دیدن سوابق بعداً از فیلتر بایگانی در فهرست لینک‌ها استفاده کنید."],
  [15, "account", "دریافت نکردن پیامک ورود", "پس از درخواست کد، پیامکی دریافت نکردم. قبل از تلاش مجدد چه چیزی را بررسی کنم؟", "درستی شماره را بررسی کنید و تا فعال شدن ارسال مجدد صبر کنید. اگر پیامک نرسید، زمان درخواست را اعلام کنید."],
  [16, "transactions", "فیلتر پرداخت‌های موفق ماه", "می‌خواهم برای بررسی فروش فقط پرداخت‌های موفق ماه گذشته را ببینم.", "در تراکنش‌ها وضعیت موفق و بازه تاریخ ماه مورد نظر را انتخاب کنید و فیلترها را اعمال کنید."],
  [18, "settlements", "افزودن حساب بانکی برای تسویه", "برای ثبت حساب بانکی جدید از کدام قسمت پنل وارد شوم؟", "بخش حساب‌های بانکی را در تنظیمات باز کنید و فرم افزودن حساب را همان‌جا تکمیل کنید."],
  [19, "links", "کپی لینک برای ارسال در پیام‌رسان", "آدرس صفحه‌ای که خودم در پنل می‌بینم برای مشتری باز نمی‌شود. کدام لینک را بفرستم؟", "جزئیات لینک را باز کنید و از دکمه کپی لینک برای برداشتن آدرس عمومی پرداخت استفاده کنید."],
  [21, "transactions", "تلاش دوباره پس از قطع اینترنت", "مشتری هنگام پرداخت اتصالش را از دست داده. باید لینک جدیدی بسازم؟", "وضعیت لینک را از پنل بررسی کنید. اگر هنوز در انتظار پرداخت و معتبر است، همان لینک برای تلاش دوباره قابل استفاده است."],
  [22, "account", "نشست‌های فعال بعد از تغییر رمز", "رمز ورود را عوض کردم. از کجا ببینم نشست دیگری روی حساب فعال است؟", "بخش امنیت حساب را باز کنید و فهرست نشست‌ها را ببینید. می‌توانید نشست‌های دیگر را از همان بخش پایان دهید."],
];

const followUps: Partial<Record<number, [string, string]>> = {
  0: ["در پیش‌نمایش خصوصی هم نام قبلی را می‌بینم. لینک را دیروز ساخته بودم.", "زمان تغییر نام و شماره لینک را اعلام کنید تا همان مورد را بررسی کنیم."],
  1: ["تلاش دوم موفق شد و کد رهگیری دارد. تلاش اول هم در فهرست می‌ماند؟", "بله، هر دو تلاش در سابقه می‌مانند. رسید فقط به تلاش موفق مربوط است."],
  9: ["شماره درخواست را پیدا کردم. برای دیدن نتیجه باید درخواست دیگری ثبت کنم؟", "وضعیت همین درخواست را در جزئیات تسویه دنبال کنید. بعد از پردازش، نتیجه در همان ردیف ثبت می‌شود."],
  14: ["لینک را بایگانی کردم. سابقه تلاش‌های قبلی از کجا باز می‌شود؟", "در فهرست لینک‌ها فیلتر بایگانی را فعال کنید و جزئیات همان لینک را باز کنید. تلاش‌های قبلی از بخش تراکنش‌ها نیز در دسترس‌اند."],
};

export function seedDemoSupportTickets(businessId: string) {
  const fixtures = tickets.map(([index, category, subject, question, answer]) => {
    const followUp = followUps[index] ?? [];
    const pending = index === 0 ? ["شماره لینک را پیدا کردم و برای بررسی بیشتر می‌فرستم."] : [];
    return {
      index, category, subject,
      state: index === 0 ? "open" : index % 3 === 1 ? "answered" : "closed",
      hours: 2 + 63 * index + 3 * (index % 4),
      messages: [question, answer, ...followUp, ...pending],
    };
  });
  return transaction(async client => {
    const business = await client.query("SELECT id FROM business WHERE id = $1 FOR NO KEY UPDATE", [businessId]);
    if (!business.rowCount) throw new Error("Development business not found");

    const { rows: [{ total }] } = await client.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM support_ticket
       WHERE business_id = $1 AND category = ANY($2::text[]) AND id NOT IN (
         SELECT md5($1::uuid::text || ':demo-support:' || n)::uuid FROM unnest($3::int[]) n
       )`, [businessId, supportedCategoryKeys, fixtures.map(fixture => fixture.index)],
    );
    if (total + fixtures.length > 200) throw new Error("The business does not have room for all demo tickets");

    const { rows: [{ added, ids }] } = await client.query<{ added: number; ids: string[] }>(
      `WITH fixtures AS (
         SELECT *, md5($1::uuid::text || ':demo-support:' || index)::uuid AS id,
           LEAST(transaction_timestamp(), (SELECT min(created_at) FROM support_ticket WHERE business_id = $1))
             - hours * interval '1 hour' AS created
         FROM jsonb_to_recordset($2::jsonb)
           AS fixture(index int, category text, subject text, state text, hours int, messages jsonb)
       ), inserted AS (
         INSERT INTO support_ticket (id, business_id, subject, category, state, created_at)
         SELECT id, $1, subject, category, state, created FROM fixtures
         WHERE NOT EXISTS (SELECT 1 FROM support_ticket WHERE id = fixtures.id)
         ORDER BY index RETURNING id
       ), messages AS (
         INSERT INTO support_message (ticket_id, sender, body, created_at)
         SELECT inserted.id, CASE WHEN position % 2 = 1 THEN 'owner' ELSE 'demo' END,
           body, created + (position - 1) * interval '20 minutes'
         FROM inserted JOIN fixtures USING (id)
         CROSS JOIN LATERAL jsonb_array_elements_text(fixtures.messages) WITH ORDINALITY AS message(body, position)
       )
       SELECT (SELECT count(*)::int FROM inserted) AS added, ARRAY(SELECT id FROM fixtures) AS ids`,
      [businessId, JSON.stringify(fixtures)],
    );
    await linkUnassignedTicketReferences(client, businessId, ids);
    return added;
  });
}
