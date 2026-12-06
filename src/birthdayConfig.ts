export interface BookPageItem {
  id: string;
  /** Đường dẫn ảnh (URL online hoặc file đặt trong thư mục public/photos/VD: ./photos/1.jpg) */
  image: string;
  /** Lời chúc hiện ra khi mở tới trang này */
  caption: string;
}

export interface BirthdaySettings {
  /** Tên người được tặng quà */
  recipientName: string;
  /** Tên người gửi */
  senderName: string;
  /** Chữ chạy hiệu ứng mưa chữ Matrix nền */
  matrixText: string;
  /** Bảng màu: 'pink' | 'blue' | 'purple' | 'custom' */
  theme: 'pink' | 'blue' | 'purple' | 'custom';
  /** Màu mưa chữ 1 (dùng khi theme = 'custom') */
  matrixColor1: string;
  /** Màu mưa chữ 2 (dùng khi theme = 'custom') */
  matrixColor2: string;
  /** Chữ chính ghép hạt sáng — ngăn cách từng nhịp bằng dấu | */
  sequenceText: string;
  /** Màu chữ chính (dùng khi theme = 'custom') */
  sequenceColor: string;
  /** Thời gian đếm ngược trước khi hiện chữ chính (3 | 5 | 10 giây) */
  countdownSeconds: 3 | 5 | 10;
  /** Bật/tắt Sách Kỷ Niệm 3D */
  enableBook: boolean;
  /** Bật/tắt hiệu ứng trái tim bay */
  enableHeart: boolean;
  /** Nhạc nền: 'happy-birthday' | 'piano-dream' | 'music-box' | 'custom' */
  musicPreset: 'happy-birthday' | 'piano-dream' | 'music-box' | 'custom';
  /** Link file nhạc MP3 riêng (VD: ./music.mp3 đặt trong thư mục public/) */
  customAudioUrl: string;
  /** Danh sách các trang ảnh & lời chúc trong Sách Kỷ Niệm */
  pages: BookPageItem[];
}

/**
 * =========================================================================
 * CẤU HÌNH LỜI CHÚC SINH NHẬT MẶC ĐỊNH (LƯU TRÊN GITHUB)
 * =========================================================================
 * Bạn có thể sửa trực tiếp file này rồi push lên GitHub,
 * HOẶC chỉnh trực tiếp trên web qua nút ⚙ -> bấm "Tải file birthdayConfig.ts"
 * và thay thế file này!
 * Khi gửi link GitHub Pages hoặc mã QR cho người khác quét,
 * họ sẽ nhận được chính xác toàn bộ lời chúc & ảnh bạn đã setup sẵn.
 */
export const DEFAULT_BIRTHDAY_CONFIG: BirthdaySettings = {
  recipientName: 'Người Đặc Biệt',
  senderName: 'Từ Trái Tim',
  matrixText: 'HAPPYBIRTHDAY',
  theme: 'pink',
  matrixColor1: '#ff69b4',
  matrixColor2: '#ff1493',
  sequenceText: 'HAPPY|BIRTHDAY|CHÚC|MỪNG|SINH|NHẬT|BẠN|❤',
  sequenceColor: '#ff69b4',
  countdownSeconds: 3,
  enableBook: true,
  enableHeart: true,
  musicPreset: 'happy-birthday',
  customAudioUrl: '',
  pages: [
    {
      id: 'p1',
      image:
        'https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=600&q=80',
      caption:
        'Chúc mừng sinh nhật! Mong tuổi mới của bạn lúc nào cũng rạng rỡ, bình an và thật nhiều niềm vui nhé! 🎂✨',
    },
    {
      id: 'p2',
      image:
        'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=600&q=80',
      caption:
        'Cảm ơn vì đã xuất hiện và mang lại thật nhiều tiếng cười ấm áp trong suốt những ngày tháng qua 💕',
    },
    {
      id: 'p3',
      image:
        'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=600&q=80',
      caption:
        'Chúc mọi ước mơ ấp ủ trong tim bạn đều sớm trở thành hiện thực thật ngọt ngào 🌟',
    },
    {
      id: 'p4',
      image:
        'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&w=600&q=80',
      caption:
        'Mãi giữ nụ cười tỏa nắng này và cùng nhau lưu giữ thêm thật nhiều kỷ niệm đẹp nữa nhé! Happy Birthday! 💖🎉',
    },
  ],
};

