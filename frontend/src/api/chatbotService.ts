import { Platform } from 'react-native';
import { ChatMessage, Destination } from '../types';
import { destinationService } from './destinationService';
import { formatPriceAmount, getDestinationPrice } from '../utils/destination';

// ============================================================================
// 1. CẤU HÌNH GOOGLE GEMINI AI & LANGCHAIN SERVER (HYBRID RAG ENGINE)
// ============================================================================
// Cách lấy Gemini API Key miễn phí (chỉ mất 15 giây):
// 1. Truy cập: https://aistudio.google.com/app/apikey
// 2. Bấm "Create API Key" -> Copy mã key (bắt đầu bằng "AIza...")
// 3. Dán vào hằng số GEMINI_API_KEY bên dưới (hoặc biến môi trường EXPO_PUBLIC_GEMINI_API_KEY)
export const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];

const LOCAL_IP = '192.168.1.27';
const getAiChatbotUrl = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:3000/api/chat';
  }
  return `http://${LOCAL_IP}:3000/api/chat`;
};

// Dữ liệu gợi ý câu hỏi mẫu ban đầu
export const TRAVEL_PROMPT_SUGGESTIONS = [
  {
    id: '1',
    icon: 'beach-outline',
    title: 'Gợi ý tour biển mùa hè',
    prompt: 'Gợi ý cho tôi các tour du lịch biển đẹp và giá hợp lý trong nước và quốc tế?',
  },
  {
    id: '2',
    icon: 'airplane-outline',
    title: 'Tour Nhật Bản & Hàn Quốc',
    prompt: 'Cho tôi xem các tour đi Nhật Bản và Hàn Quốc hiện đang có trên ứng dụng?',
  },
  {
    id: '3',
    icon: 'pricetag-outline',
    title: 'Tour tiết kiệm dưới 6 triệu',
    prompt: 'Tôi có ngân sách dưới 6.000.000 VNĐ, có những tour nào phù hợp?',
  },
  {
    id: '4',
    icon: 'compass-outline',
    title: 'Tour miền Bắc (Sapa, Hạ Long)',
    prompt: 'Tư vấn giúp tôi các tour đi Sapa, Hà Giang hoặc Vịnh Hạ Long?',
  },
  {
    id: '5',
    icon: 'document-text-outline',
    title: 'Gói dịch vụ & Chính sách hủy',
    prompt: 'Cho tôi hỏi giá các gói dịch vụ (Cơ bản, Nâng cao, Luxury) và quy định hoàn hủy tour?',
  },
];

// Bỏ dấu tiếng Việt để tìm kiếm linh hoạt (ví dụ gõ "da nang" hay "Đà Nẵng" đều khớp)
const normalizeVietnamese = (str: string): string => {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
};

// Cache danh sách destinations từ MongoDB để phản hồi cực nhanh
let cachedDestinations: Destination[] | null = null;
let lastFetchTime = 0;

const getLiveDestinations = async (): Promise<Destination[]> => {
  const now = Date.now();
  if (cachedDestinations && cachedDestinations.length > 0 && now - lastFetchTime < 5 * 60 * 1000) {
    return cachedDestinations;
  }
  try {
    const list = await destinationService.getAllDestinations();
    if (list && list.length > 0) {
      cachedDestinations = list;
      lastFetchTime = now;
      return list;
    }
  } catch (e) {
    console.warn('⚠️ Không thể lấy danh sách tour live cho AI:', e);
  }
  return cachedDestinations || [];
};

// Xây dựng ngữ cảnh RAG từ dữ liệu thực tế trong MongoDB để nạp cho Gemini AI
const buildDatabaseContextForAI = (destinations: Destination[]): string => {
  const tourLines = destinations
    .map((d, idx) => {
      const priceText = formatPriceAmount(getDestinationPrice(d));
      const highlights = d.highlights && d.highlights.length > 0 ? d.highlights.join(', ') : '';
      return `${idx + 1}. Tên tour: "${d.name}" | Quốc gia: ${d.country} | Danh mục: ${d.category} | Thời lượng: ${d.duration || '5 ngày'} | Giá cơ bản: ${priceText}/khách | Đánh giá: ${d.rating}⭐ | Điểm nổi bật: ${highlights}`;
    })
    .join('\n');

  return `Bạn là Trợ lý Du lịch AI chính thức của ứng dụng "Travelling App".
Hãy trả lời thân thiện, nhiệt tình, trình bày rõ ràng có gạch đầu dòng và emoji đẹp mắt bằng tiếng Việt.
Dưới đây là DỮ LIỆU THỰC TẾ các tour đang mở bán trong cơ sở dữ liệu MongoDB của Travelling App:
${tourLines}

THÔNG TIN GÓI DỊCH VỤ & PHỤ THU KHI ĐẶT TOUR:
- Gói Cơ Bản: Miễn phí (Khách sạn 3 sao, Bữa sáng, Hướng dẫn viên, Xe đưa đón sân bay).
- Gói Nâng Cao (Phổ biến): +4.990.000 ₫/khách (Khách sạn 4 sao, Bữa sáng + tối, HDV chuyên nghiệp, Xe VIP, Bảo hiểm du lịch).
- Gói Luxury: +12.990.000 ₫/khách (Khách sạn 5 sao, Tất cả bữa ăn, HDV riêng, Xe Limousine, Bảo hiểm cao cấp, Spa & Massage).
- Dịch vụ bổ sung Chụp ảnh kỷ niệm: +1.290.000 ₫/khách (Chụp ảnh chuyên nghiệp, chỉnh sửa ảnh, album kỹ thuật số).
- Thuế & phí dịch vụ khi thanh toán: 10% trên tổng giá trị tạm tính.
- Phương thức thanh toán: Thẻ tín dụng, Ví điện tử, Chuyển khoản ngân hàng (trạng thái Đã xác nhận - CONFIRMED) hoặc Thanh toán khi nhận dịch vụ COD (Chờ xử lý - PENDING).
- Chính sách hoàn hủy: Hủy trước 7 ngày hoàn 100%, trước 3-6 ngày hoàn 70%, trước 24-48h hoàn 50%, dưới 24h không hoàn tiền. Người dùng có thể hủy trực tiếp tại tab "Chuyến đi (Trips)" -> "Sắp khởi hành" -> bấm nút "Hủy".

QUY TẮC TƯ VẤN:
1. Luôn ưu tiên gợi ý đúng tên tour và báo đúng mức giá đang có trong danh sách dữ liệu thực tế ở trên.
2. Nếu khách hỏi tính tổng chi phí cho nhiều người hoặc kèm gói dịch vụ, hãy tính toán chi tiết giúp khách.
3. Nếu khách hỏi kinh nghiệm du lịch, thời tiết, ăn uống, văn hóa hoặc câu hỏi tự do, hãy kết hợp kiến thức du lịch của bạn để tư vấn thật hữu ích.`;
};

// ============================================================================
// 2. LỚP 1: GỌI GOOGLE GEMINI AI KÈM DỮ LIỆU MONGODB (RAG)
// ============================================================================
const askGeminiWithDatabaseRAG = async (
  userMessage: string,
  destinations: Destination[],
  history: ChatMessage[] = []
): Promise<string | null> => {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.trim().length < 10) {
    return null;
  }

  try {
    const systemPrompt = buildDatabaseContextForAI(destinations);
    const recentHistory = history.slice(-6).map((msg) => ({
      role: msg.sender === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    }));

    const contents = [
      ...recentHistory,
      {
        role: 'user',
        parts: [{ text: userMessage }],
      },
    ];

    for (const modelName of GEMINI_MODELS) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${GEMINI_API_KEY.trim()}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 1024,
            },
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return text.trim();
          }
        } else {
          console.warn(`⚠️ Gemini model ${modelName} trả về mã lỗi:`, response.status);
        }
      } catch (innerErr) {
        clearTimeout(timeoutId);
        console.warn(`⚠️ Model ${modelName} timeout/lỗi, thử model tiếp theo...`);
      }
    }
  } catch (error) {
    console.warn('⚠️ Không thể gọi Gemini API, chuyển sang Smart MongoDB Search:', error);
  }
  return null;
};

// ============================================================================
// 3. LỚP 2: TRA CỨU THÔNG MINH TRỰC TIẾP TRÊN 32 TOUR MONGODB (KHÔNG CẦN KEY)
// ============================================================================
const formatTourItemBullet = (d: Destination, index?: number): string => {
  const prefix = index !== undefined ? `${index + 1}. ` : '• ';
  const price = formatPriceAmount(getDestinationPrice(d));
  const highlights =
    d.highlights && d.highlights.length > 0
      ? `\n   ✨ *Điểm nổi bật:* ${d.highlights.slice(0, 4).join(', ')}`
      : '';
  return `${prefix}**${d.name}** (${d.country})\n   💰 Giá cơ bản: **${price}/khách** | ⏱️ ${d.duration || '5 ngày'} | ⭐ ${d.rating}${highlights}`;
};

const searchLiveDatabaseResponse = (query: string, destinations: Destination[]): string => {
  const norm = normalizeVietnamese(query);

  // 1. Chào hỏi giao tiếp tự nhiên
  if (/^(hi|hello|xin chao|chao|alo|hey|chao ban|chao bot|ban la ai)(\b|$)/.test(norm)) {
    return `👋 Xin chào bạn! Mình là **Trợ lý Du lịch AI** của Travelling App (hiện đang kết nối trực tiếp với **${destinations.length} tuyến tour** trên hệ thống).

Bạn có thể hỏi tự do bất kỳ điều gì, ví dụ:
• *"Tư vấn cho mình tour đi Sapa hoặc Hà Giang"*
• *"Có tour nào đi Nhật Bản, Hàn Quốc hay Trung Quốc không?"*
• *"Tìm giúp mình các tour giá dưới 6 triệu"*
• *"Giá Gói Nâng Cao và Gói Luxury bao nhiêu tiền?"*
• *"Cách hủy chuyến đi và chính sách hoàn tiền"*

Bạn đang dự định đi du lịch ở đâu để mình tư vấn ngay nhé! 🌍`;
  }

  // 2. Hỏi về các Gói dịch vụ (Cơ bản, Nâng cao, Luxury, Chụp ảnh)
  if (
    norm.includes('goi nang cao') ||
    norm.includes('goi luxury') ||
    norm.includes('goi co ban') ||
    norm.includes('goi dich vu') ||
    norm.includes('chup anh ky niem')
  ) {
    return `💎 **Bảng giá các Gói dịch vụ & Tiện ích khi đặt tour trên Travelling App:**

1. **Gói Cơ Bản — Miễn phí (Đã bao gồm trong giá tour):**
   • Khách sạn 3 sao (Phòng Standard), bữa sáng, hướng dẫn viên, xe đưa đón sân bay.
2. **Gói Nâng Cao (Phổ biến) — +4.990.000 ₫/khách:**
   • Khách sạn 4 sao (Phòng Deluxe), bữa sáng + tối, HDV chuyên nghiệp, xe đưa đón VIP, bảo hiểm du lịch.
3. **Gói Luxury — +12.990.000 ₫/khách:**
   • Khách sạn 5 sao (Phòng Suite giường King Size), tất cả bữa ăn, HDV riêng, xe Limousine, bảo hiểm cao cấp, Spa & Massage.
4. **Dịch vụ bổ sung: Chụp ảnh kỷ niệm — +1.290.000 ₫/khách:**
   • Nhiếp ảnh gia chuyên nghiệp, chỉnh sửa ảnh hậu kỳ & gửi Album kỹ thuật số.

👉 Khi đặt tour, hệ thống sẽ tự động tính: **(Giá tour cơ bản + Giá gói dịch vụ) × Số khách + 10% Thuế & phí**.`;
  }

  // 3. Hỏi về Hủy tour & Chính sách hoàn tiền
  if (
    norm.includes('huy') ||
    norm.includes('hoan tien') ||
    norm.includes('chinh sach') ||
    norm.includes('doi tour') ||
    norm.includes('cancel')
  ) {
    return `📜 **Chính sách Hủy tour & Hoàn tiền của Travelling App:**
- **Hủy trước 7 ngày khởi hành:** Hoàn tiền **100%** không mất phí.
- **Hủy trước 3 - 6 ngày:** Hoàn tiền **70%** tổng giá trị đơn đặt.
- **Hủy trước 24 - 48 giờ:** Hoàn tiền **50%**.
- **Hủy trong vòng 24 giờ:** Không hỗ trợ hoàn tiền.

👉 **Cách hủy chuyến đi trên ứng dụng:**
Bạn mở tab **Chuyến đi (Trips)** ở thanh menu dưới cùng $\rightarrow$ Chọn mục **Sắp khởi hành** $\rightarrow$ Bấm nút **"Hủy"** trên thẻ chuyến đi (hoặc bấm vào *Xem chi tiết* rồi chọn *Hủy đặt chỗ*). Đơn sẽ lập tức chuyển sang trạng thái **Đã hủy** trong phần Lịch sử chuyến đi!`;
  }

  // 4. Hỏi về Thanh toán
  if (
    norm.includes('thanh toan') ||
    norm.includes('payment') ||
    norm.includes('tra tien') ||
    norm.includes('the tin dung') ||
    norm.includes('chuyen khoan') ||
    norm.includes('cod')
  ) {
    return `💳 **Các phương thức thanh toán trên Travelling App:**
1. **Thẻ tín dụng / Ghi nợ quốc tế (Visa, MasterCard):** Xác nhận đơn tự động tức thì (Trạng thái: *Đã xác nhận*).
2. **Ví điện tử (MoMo, ZaloPay):** Thanh toán nhanh chóng, bảo mật.
3. **Chuyển khoản ngân hàng trực tuyến.**
4. **Thanh toán khi nhận dịch vụ (COD):** Đặt giữ chỗ trước, thanh toán trực tiếp khi bắt đầu chuyến đi.

*(Mọi giao dịch đều được lưu mã tham chiếu TXN-... và hỗ trợ xem lại hóa đơn trong mục Chuyến đi của tôi)*.`;
  }

  // 5. Hỏi theo Ngân sách / Giá tiền (ví dụ: "dưới 6 triệu", "dưới 10 triệu", "tour giá rẻ", "tiết kiệm")
  const millionMatch = norm.match(/(\d+)\s*(tr|trieu)/);
  if (
    millionMatch ||
    norm.includes('tiet kiem') ||
    norm.includes('gia re') ||
    norm.includes('ngan sach') ||
    norm.includes('bao nhieu tien')
  ) {
    const budgetMillions = millionMatch ? parseInt(millionMatch[1], 10) : 7;
    const maxVnd = budgetMillions * 1000000;

    // Lọc các tour VNĐ có giá <= maxVnd
    const affordable = destinations
      .filter((d) => {
        const p = getDestinationPrice(d);
        return p >= 100000 && p <= maxVnd;
      })
      .sort((a, b) => getDestinationPrice(a) - getDestinationPrice(b));

    if (affordable.length > 0) {
      const listText = affordable
        .slice(0, 5)
        .map((d, i) => formatTourItemBullet(d, i))
        .join('\n\n');
      return `💰 **Các tour du lịch có mức giá cực tốt (dưới ${formatPriceAmount(maxVnd)}) đang mở bán trên hệ thống:**\n\n${listText}\n\n👉 Bạn ấn tượng với tuyến nào nhất để mình tư vấn lịch trình chi tiết và tính tổng chi phí cho bạn nhé!`;
    }
  }

  // 6. Tìm kiếm khớp trực tiếp với Tên địa điểm / Quốc gia / Mô tả trong 32 tour MongoDB
  // Tách các cụm địa danh phổ biến hoặc từ khóa trong câu hỏi của người dùng
  const stopWords = new Set([
    'toi', 'minh', 'ban', 'cho', 'hoi', 'muon', 'di', 'du', 'lich', 'tour',
    'nao', 'co', 'khong', 'dep', 'nhat', 'gia', 'bao', 'nhieu', 'tu', 'van',
    'giup', 've', 'lich', 'trinh', 'ngay', 'dem', 'o', 'tai', 'den', 'voi',
    'nhung', 'cac', 'mot', 'va', 'hoac', 'la', 'the', 'nao', 'vay', 'nhi',
    'xem', 'tim', 'kiem', 'goi', 'y', 'diem', 'tren', 'ung', 'dung', 'app',
  ]);

  const queryTokens = norm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));

  if (queryTokens.length > 0 && destinations.length > 0) {
    const scored = destinations
      .map((d) => {
        const nameNorm = normalizeVietnamese(d.name);
        const countryNorm = normalizeVietnamese(d.country);
        const descNorm = normalizeVietnamese(d.description || '');
        const highlightsNorm = normalizeVietnamese((d.highlights || []).join(' '));
        const categoryNorm = normalizeVietnamese(d.category || '');

        let score = 0;

        // Khớp cụm 2 từ liên tiếp (ví dụ: "da nang", "nha trang", "ha giang", "nhat ban", "han quoc", "trung quoc", "ai cap", "hoa ky", "da lat", "ha long", "ninh binh")
        for (let i = 0; i < queryTokens.length - 1; i++) {
          const phrase = `${queryTokens[i]} ${queryTokens[i + 1]}`;
          if (nameNorm.includes(phrase)) score += 15;
          if (countryNorm.includes(phrase)) score += 12;
          if (highlightsNorm.includes(phrase) || descNorm.includes(phrase)) score += 6;
        }

        // Khớp từng từ đơn
        for (const token of queryTokens) {
          if (token.length >= 3) {
            if (nameNorm.includes(token)) score += 4;
            if (countryNorm.includes(token)) score += 4;
            if (highlightsNorm.includes(token)) score += 2;
            if (descNorm.includes(token)) score += 1;
          }
          // Từ khóa chủ đề
          if ((token === 'bien' || token === 'dao') && categoryNorm === 'beach') score += 6;
          if ((token === 'nui' || token === 'thien' || token === 'nhien') && categoryNorm === 'nature') score += 5;
          if ((token === 'van' || token === 'hoa' || token === 'chua') && categoryNorm === 'cultural') score += 4;
          if ((token === 'luxury' || token === 'sang' || token === 'vip') && categoryNorm === 'luxury') score += 6;
        }

        // Các tên địa danh viết tắt/đồng nghĩa thông dụng
        if ((norm.includes('han quoc') || norm.includes('korea') || norm.includes('seoul')) && (nameNorm.includes('seoul') || countryNorm.includes('korea') || countryNorm.includes('han quoc'))) {
          score += 20;
        }
        if ((norm.includes('da lat') || norm.includes('langbiang') || norm.includes('samten')) && (nameNorm.includes('samten') || nameNorm.includes('langbiang') || descNorm.includes('da lat'))) {
          score += 20;
        }
        if ((norm.includes('my') || norm.includes('usa') || norm.includes('hoa ky') || norm.includes('hollywood')) && nameNorm.includes('hoa ky')) {
          score += 20;
        }
        if ((norm.includes('dai loan') || norm.includes('taiwan') || norm.includes('dai bac')) && nameNorm.includes('taiwan')) {
          score += 20;
        }
        if ((norm.includes('thai lan') || norm.includes('thailand') || norm.includes('bangkok') || norm.includes('pattaya')) && nameNorm.includes('thailand')) {
          score += 20;
        }

        return { destination: d, score };
      })
      .filter((item) => item.score >= 5)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 1) {
      const d = scored[0].destination;
      const price = formatPriceAmount(getDestinationPrice(d));
      const highlights =
        d.highlights && d.highlights.length > 0
          ? d.highlights.map((h) => `  • ${h}`).join('\n')
          : '  • Tham quan các danh thắng nổi tiếng và trải nghiệm ẩm thực địa phương';
      const amenities =
        d.amenities && d.amenities.length > 0
          ? d.amenities.join(', ')
          : 'Khách sạn tiêu chuẩn, Bữa sáng, Hướng dẫn viên, Xe đưa đón';

      return `🌟 **Thông tin chi tiết tuyến: ${d.name}**
- **Quốc gia / Khu vực:** ${d.country}
- **Thời lượng:** ${d.duration || '5 ngày'}
- **Giá tour cơ bản:** **${price} / khách**
- **Đánh giá:** ${d.rating} ⭐ (${d.reviews || 120} lượt đánh giá)
- **Mô tả:** ${d.description || d.shortDescription || 'Hành trình khám phá trọn vẹn với dịch vụ chất lượng cao.'}
- **Các điểm tham quan nổi bật:**
${highlights}
- **Tiện ích đi kèm:** ${amenities}

💡 *Bạn có thể mở trang chi tiết của tour **${d.name}** và bấm **"Đặt ngay"** để chọn ngày khởi hành cùng các gói dịch vụ (Cơ bản / Nâng cao / Luxury) nhé!*`;
    }

    if (scored.length > 1) {
      const topMatches = scored.slice(0, 5).map((item) => item.destination);
      const listText = topMatches.map((d, i) => formatTourItemBullet(d, i)).join('\n\n');
      return `✈️ **Mình tìm thấy ${scored.length} tuyến tour phù hợp với yêu cầu của bạn trên hệ thống:**\n\n${listText}\n\n👉 Bạn muốn xem chi tiết lịch trình hay tính tổng chi phí của tour nào trong danh sách trên, cứ nhắn tên tour đó cho mình nhé!`;
    }
  }

  // 7. Nếu câu hỏi chung chung không khớp từ khóa nào, hiển thị các tour nổi bật thực tế từ MongoDB
  const featured = destinations.slice(0, 4);
  const featuredText =
    featured.length > 0
      ? '\n\n🔥 **Một số tuyến tour đang được yêu thích nhất trên hệ thống:**\n' +
        featured.map((d, i) => formatTourItemBullet(d, i)).join('\n\n')
      : '';

  return `Cảm ơn bạn đã hỏi về **"${query}"**! 🌍

Hiện tại hệ thống Travelling App đang có **${destinations.length} tuyến tour** trong nước (*Nha Trang, Đà Nẵng, Sapa, Hà Giang, Hạ Long, Ninh Bình, Đà Lạt, Cà Mau, Phong Nha...*) và quốc tế (*Nhật Bản, Hàn Quốc, Trung Quốc, Đài Loan, Thái Lan, Malaysia, Pháp, Bali, Dubai, Ai Cập, Hoa Kỳ...*).${featuredText}

👉 Bạn hãy nhắn **tên địa điểm** muốn đi hoặc **mức ngân sách dự kiến** (ví dụ: *"Tour đi Sapa"*, *"Tour Nhật Bản"*, *"Tour dưới 6 triệu"*) để mình tra cứu thông tin và báo giá chính xác cho bạn nhé!`;
};

// ============================================================================
// 4. SERVICE CHÍNH (TỰ ĐỘNG KẾT HỢP GEMINI AI + LANGCHAIN + MONGODB SEARCH)
// ============================================================================
export const chatbotService = {
  /**
   * Gửi tin nhắn đến Trợ lý AI:
   * - Ưu tiên 1: Google Gemini AI + Dữ liệu thực tế từ 32 tour MongoDB (RAG) nếu có GEMINI_API_KEY
   * - Ưu tiên 2: Server LangChain local (port 3000) nếu đang bật
   * - Ưu tiên 3: Công cụ tra cứu thông minh trực tiếp trên 32 tour MongoDB (hoạt động 100% không cần API key)
   */
  async sendMessage(
    message: string,
    threadId: string = 'travel_session_default',
    history: ChatMessage[] = []
  ): Promise<string> {
    const trimmed = message.trim();
    if (!trimmed) {
      return 'Xin lỗi, tôi chưa nhận được câu hỏi. Bạn vui lòng nhập lại nhé!';
    }

    // Lấy danh sách 32 điểm đến thực tế từ MongoDB (hoặc cache)
    const destinations = await getLiveDestinations();

    // 1. Nếu đã cấu hình GEMINI_API_KEY -> Gọi Gemini AI kèm toàn bộ dữ liệu 32 tour MongoDB
    if (GEMINI_API_KEY && GEMINI_API_KEY.trim().length >= 10) {
      const geminiReply = await askGeminiWithDatabaseRAG(trimmed, destinations, history);
      if (geminiReply) {
        return geminiReply;
      }
    }

    // 2. Nếu có bật server LangChain local trên port 3000 -> Gọi thử trong 1.8s
    try {
      const apiUrl = getAiChatbotUrl();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
          threadId: threadId,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data.reply || data.content || data.answer) {
          return data.reply || data.content || data.answer;
        }
      }
    } catch {
      // Bỏ qua nếu server port 3000 không bật
    }

    // 3. Tra cứu thông minh trực tiếp trên dữ liệu 32 tour MongoDB
    await new Promise((resolve) => setTimeout(resolve, 450));
    return searchLiveDatabaseResponse(trimmed, destinations);
  },
};
