export function getErrorMessage(error) {
  if (!error) return 'Bilinmeyen bir hata oluştu.';

  // Supabase/Postgres error codes
  if (error.code === '23P01') {
    return 'Bu personel seçilen saatte zaten dolu. Lütfen farklı bir saat veya personel seçin.';
  }
  if (error.code === '23505') {
    return 'Bu kayıt zaten mevcut. Lütfen bilgileri kontrol edin.';
  }
  if (error.code === '23503') {
    return 'Bu işlem başka kayıtlarla ilişkili olduğu için yapılamıyor.';
  }
  if (error.code === 'P0001') {
    // Custom raise exception from trigger
    return error.message || 'Bu işlem veritabanı tarafından reddedildi.';
  }
  if (error.code === '42501') {
    return 'Bu işlem için yetkiniz bulunmuyor.';
  }
  if (error.code === '22P02') {
    return 'Geçersiz veri formatı. Lütfen bilgileri kontrol edin.';
  }
  if (error.code === '23514') {
    return 'Veri doğrulama hatası. Lütfen bilgileri kontrol edin.';
  }

  // Auth errors
  if (error.message?.includes('Invalid login credentials')) {
    return 'E-posta veya şifre hatalı.';
  }
  if (error.message?.includes('Email not confirmed')) {
    return 'E-posta adresi henüz doğrulanmamış.';
  }
  if (error.message?.includes('User already registered')) {
    return 'Bu e-posta adresi zaten kayıtlı.';
  }
  if (error.message?.includes('Password should be at least')) {
    return 'Şifre en az 6 karakter olmalıdır.';
  }
  if (error.message?.includes('rate limit')) {
    return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
  }
  if (error.message?.includes('session')) {
    return 'Oturum süresi doldu. Lütfen tekrar giriş yapın.';
  }

  // Package session errors (from trigger)
  if (error.message?.includes('hak') || error.message?.includes('seans')) {
    return error.message;
  }

  return error.message || 'Bilinmeyen bir hata oluştu.';
}