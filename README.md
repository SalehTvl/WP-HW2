# جعبه لایتنر (Leitner Box)

اپلیکیشن مرور فلش‌کارت با روش جعبه لایتنر، پیاده‌سازی‌شده با React و TypeScript (کاملاً سمت کاربر با ذخیره‌سازی در `localStorage`).

## اجرای پروژه
```bash
pnpm install
pnpm dev
```

## بررسی تایپ و بیلد
```bash
pnpm typecheck
pnpm build
```

## ساختار پروژه
- `src/types/leitner.ts`: تعریف تایپ‌ها و اینترفیس‌های اصلی (Deck, Flashcard, StudySession, Settings)
- `src/logic/leitner.ts`: منطق خالص جعبه لایتنر (۵ جعبه با فاصله‌های ۱، ۲، ۴، ۸ و ۱۶ روز یا دقیقه)
- `src/logic/storage.ts`: ذخیره، بازیابی و اعتبارسنجی داده‌ها در `localStorage` و ورود JSON
- `src/logic/cloze.ts`: پارس کردن کارت‌های جای‌خالی (`[[...]]`) و به‌روزرسانی بدون تغییر وضعیت کارت‌های قبلی
- `src/pages/`: صفحات مجموعه‌ها، مدیریت کارت‌ها، جلسه مطالعه، همه کارت‌ها، تنظیمات و آزمون نوشتاری
- `src/styles/`: متغیرهای CSS و استایل‌های واکنش‌گرا
