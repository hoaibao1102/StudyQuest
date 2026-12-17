// Super Simple Everyday Examples for All Concepts (Dễ hiểu như cho học sinh lớp 3)
import type { Knowledge } from "../types";

export interface ConceptExample {
  story: string;
  tldr: string;
  icon?: string;
  trapWarning?: string;
  isCurated?: boolean;
}

// Curated high-impact analogies & everyday stories
const CURATED_EXAMPLES: Record<string, ConceptExample> = {
  // --- MLN111 / MLN122 (KTCT & Triết học Mác - Lênin) ---
  "MLN111-CH01": {
    story: "Con người muốn sống thì phải có cơm ăn, áo mặc và nhà ở. Để có những thứ đó, chúng ta bắt buộc phải bắt tay vào cuốc đất trồng lúa, dệt vải, xây nhà. Nếu cả xã hội ngừng lao động sản xuất thì con người không thể tồn tại được.",
    tldr: "Lao động sản xuất là gốc rễ nuôi sống và phát triển toàn bộ xã hội loài người.",
    trapWarning: "Đừng nhầm: Máy móc tự động không tự nhiên sinh ra của cải, chúng chỉ là công cụ do con người tạo ra.",
  },
  "MLN111-CH02": {
    story: "Bạn làm một chiếc bánh kem: Chiếc bánh vừa để bạn ăn ngon miệng (Giá trị sử dụng), vừa có thể mang ra chợ bán lấy 50.000đ (Giá trị trao đổi). Nếu không ai cần ăn bánh kem của bạn thì nó không thể trở thành hàng hóa.",
    tldr: "Hàng hóa luôn có 2 mặt: Công dụng để dùng và Giá trị để đem đi buôn bán đổi chác.",
    trapWarning: "Vật có ích nhưng không do lao động tạo ra hoặc không đem bán (như không khí) thì KHÔNG phải là hàng hóa.",
  },
  "MLN111-CH03": {
    story: "Bạn thuê một người thợ làm việc 8 tiếng một ngày. Trong 4 tiếng đầu, thợ đã làm ra đủ số bánh để bù tiền lương 200k bạn trả. 4 tiếng sau, người thợ tiếp tục làm ra thêm 200k tiền bánh nữa nhưng bạn giữ lại toàn bộ → Đó chính là Giá trị thặng dư.",
    tldr: "Giá trị thặng dư là phần công sức của người làm thuê bị nhà tư bản giữ lại làm tiền lời.",
    trapWarning: "Giá trị thặng dư sinh ra từ sức lao động sống của con người, không phải do máy móc tự đẻ ra tiền.",
  },
  "MLN122-CH01": {
    story: "Trái đất tự quay quanh mặt trời dù con người có thích hay không. Quy luật kinh tế và lịch sử cũng vậy: xã hội phát triển theo các quy luật tự nhiên khách quan, không phụ thuộc vào ý muốn chủ quan của bất kỳ ai.",
    tldr: "Thế giới vật chất và quy luật vận động tồn tại khách quan, có trước và quyết định ý thức con người.",
    trapWarning: "Ý thức con người có thể tác động trở lại thế giới, nhưng không thể tạo ra vật chất từ hư vô.",
  },
  "MLN122-CH02": {
    story: "Bạn đun một ấm nước: Nước nóng dần lên từ 20°C lên 99°C (tích lũy về Lượng). Đúng lúc chạm 100°C, nước sôi bùng lên và biến thành hơi nước (biến đổi về Chất). Học tập cũng vậy: mỗi ngày học một ít, đến kỳ thi sẽ thông thái vượt bậc.",
    tldr: "Tích lũy đủ về lượng sẽ dẫn đến sự thay đổi nhảy vọt về chất.",
    trapWarning: "Chưa đủ lượng mà đòi thay đổi chất sẽ bị nôn nóng, đốt cháy giai đoạn dẫn đến thất bại.",
  },
  "MLN122-C2-01": {
    story: "Bác thợ mộc dùng cưa bào đóng cái bàn (lao động cụ thể → tạo công dụng ngồi học). Nhưng dù là bác thợ mộc hay cô thợ may, cả hai đều phải bỏ mồ hôi, công sức, thời gian (lao động trừu tượng → tạo ra giá trị để quy đổi ra tiền).",
    tldr: "Lao động cụ thể tạo ra công dụng khác nhau; lao động trừu tượng là thước đo chung tạo nên giá trị hàng hóa.",
    trapWarning: "Tăng năng suất lao động làm giá trị 1 sản phẩm GIẢM xuống; còn tăng cường độ lao động thì giá trị 1 sản phẩm KHÔNG đổi.",
  },
  "MLN122-C2-02": {
    story: "Khi tiệm trà sữa bán đắt hơn giá trị thật, nhiều quán mới sẽ đổ xô mở ra làm nguồn cung tăng → giá tự kéo xuống. Đó chính là 'bàn tay vô hình' của quy luật giá trị tự điều tiết sản xuất và lưu thông.",
    tldr: "Giá cả xoay quanh giá trị dưới tác động của cung – cầu; ai sản xuất tốn ít công hơn mức trung bình xã hội sẽ thắng.",
    trapWarning: "Quy luật giá trị là quy luật kinh tế CƠ BẢN nhất của sản xuất hàng hóa, không phải quy luật cung – cầu.",
  },
  "MLN122-C3-02": {
    story: "Chủ xưởng có 2 cách kiếm thêm lời: Cách 1 bắt công nhân làm thêm giờ từ 8 tiếng lên 10 tiếng (thặng dư tuyệt đối). Cách 2 mua máy cắt siêu tốc giúp đồ ăn rẻ hơn nên tiền công trả nhỏ lại, phần lời phình ra (thặng dư tương đối).",
    tldr: "Tuyệt đối = kéo dài giờ làm / tăng cường độ; Tương đối = tăng năng suất lao động xã hội làm rút ngắn thời gian lao động tất yếu.",
    trapWarning: "Giá trị thặng dư siêu ngạch chỉ là hình thức biến tướng của thặng dư tương đối (nhờ công nghệ vượt trội riêng lẻ).",
  },
  "MLN122-C3-04": {
    story: "Quán phở bỏ 100 triệu mua nồi điện xài 5 năm (tư bản cố định – hao mòn từng phần) và 10 triệu mua thịt bò, bánh phở nấu bán hết trong ngày (tư bản lưu động – quay vòng 1 lần). Nếu năm sau ra loại nồi mới nấu nhanh gấp đôi giá rẻ hơn, nồi cũ mất giá ngay → đó là hao mòn vô hình.",
    tldr: "Tư bản cố định chuyển giá trị dần từng phần (máy móc, nhà xưởng); tư bản lưu động chuyển hết trong 1 chu kỳ (nguyên liệu, lương).",
    trapWarning: "Đừng lẫn phân loại c/v (vai trò tạo ra m) với cố định/lưu động (cách chuyển giá trị vào sản phẩm).",
  },
  "MLN122-C4-01": {
    story: "Thay vì 10 hãng gọi xe nhỏ tự chạy khuyến mãi cạnh tranh nhau, 2 ông lớn hợp nhất mua lại đối thủ để kiểm soát 80% thị phần, tự định giá cước cao hơn mức bình thường → đó là độc quyền sinh ra từ chính cạnh tranh tự do.",
    tldr: "Độc quyền không xóa bỏ cạnh tranh mà biến nó thành cuộc đấu khốc liệt hơn giữa các tập đoàn khổng lồ.",
    trapWarning: "Cạnh tranh tự do xuất khẩu HÀNG HÓA; còn giai đoạn độc quyền đặc trưng bằng xuất khẩu TƯ BẢN (đầu tư vốn ra nước ngoài).",
  },
  "MLN122-C6-01": {
    story: "Hãy nhớ 4 đời công nghiệp qua 4 món đồ: 1.0 = Tàu hỏa hơi nước; 2.0 = Bóng đèn điện & dây chuyền xe hơi; 3.0 = Máy tính & Internet; 4.0 = AI, robot thông minh và nhà tự động hóa kết nối IoT.",
    tldr: "Mỗi cuộc Cách mạng công nghiệp đều là bước nhảy vọt về công cụ lao động.",
    trapWarning: "CMCN 1.0 khởi phát ở Anh (cơ khí hóa), còn thuật ngữ CMCN 4.0 lần đầu xuất hiện tại Đức năm 2011.",
  },

  // --- VNR202 (Lịch sử Đảng CSVN) ---
  "VNR202-C1-04": {
    story: "Lập đội đi giải phóng đất nước, Cương lĩnh tháng 2/1930 của Nguyễn Ái Quốc ưu tiên dồn sức đuổi giặc Pháp trước và kêu gọi mọi tầng lớp yêu nước cùng chung tay. Còn Luận cương 10/1930 lại chia rẽ vì đặt nặng đấu tranh giai cấp và bỏ quên các tầng lớp trung gian.",
    tldr: "Cương lĩnh đầu tiên (2/1930) đặt độc lập dân tộc lên hàng đầu và đoàn kết rộng rãi; Luận cương (10/1930) bị hẹp hòi về lực lượng.",
    trapWarning: "Đặt chống đế quốc lên hàng đầu là điểm sáng của Cương lĩnh 2/1930, KHÔNG phải Luận cương 10/1930.",
  },
  "VNR202-C2-04": {
    story: "Khi Thế chiến II bùng nổ, nhà đang cháy (Pháp – Nhật đàn áp), nên Đảng tạm gác chuyện chia ruộng đất (việc nội bộ) để dồn toàn lực cứu nhà trước (giải phóng dân tộc) và lập Mặt trận Việt Minh để ai yêu nước cũng có thể tham gia.",
    tldr: "Chuyển hướng 1939–1941 đặt giải phóng dân tộc làm nhiệm vụ tối thượng và thành lập Mặt trận Việt Minh (5/1941).",
    trapWarning: "Hội nghị TW 6 (11/1939) là mở đầu chuyển hướng; Hội nghị TW 8 (5/1941) do Nguyễn Ái Quốc chủ trì mới là hoàn chỉnh.",
  },
  "VNR202-C3-01": {
    story: "Sau Cách mạng Tháng Tám, nhà ta bị 2 đối thủ vây hai đầu: Tưởng ở phía Bắc, Pháp ở phía Nam. Ta không thể đánh cùng lúc 2 ông lớn nên đầu tiên 'hòa Tưởng để đánh Pháp' (9/1945–3/1946), rồi khi Pháp – Tưởng bắt tay nhau ta lại 'hòa Pháp để đuổi 20 vạn quân Tưởng về nước' (Hiệp định Sơ bộ 6/3/1946).",
    tldr: "Sách lược 'hòa để tiến': tránh cùng lúc đối đầu nhiều kẻ thù, tranh thủ thời gian vàng để củng cố lực lượng.",
    trapWarning: "Nhớ kỹ mốc đảo chiều: trước 3/1946 hòa Tưởng đánh Pháp; từ 6/3/1946 trở đi hòa Pháp đuổi Tưởng.",
  },
  "VNR202-C4-02": {
    story: "Kháng chiến chống Mỹ giống như một đội bóng chơi 2 tuyến: Miền Bắc là 'hậu phương' sản xuất lương thực, vũ khí, nuôi quân (quyết định nhất cho cả cuộc chơi lâu dài); Miền Nam là 'tiền tuyến' trực tiếp ghi bàn đánh đuổi địch (quyết định trực tiếp cho việc giải phóng miền Nam).",
    tldr: "Đại hội III (1960): Miền Bắc xây dựng CNXH (quyết định nhất), Miền Nam cách mạng DTDCND (quyết định trực tiếp).",
    trapWarning: "Rất hay bẫy đảo 2 cụm từ: 'quyết định NHẤT' = miền Bắc; 'quyết định TRỰC TIẾP' = miền Nam.",
  },
  "VNR202-C6-01": {
    story: "Trước 1986, kinh tế bao cấp giống như mọi người ăn chung một nồi cơm dù làm nhiều hay làm ít → ai cũng ỷ lại, hàng hóa khan hiếm. Đại hội VI (1986) đổi luật chơi: xóa tem phiếu bao cấp, cho phép nhiều thành phần kinh tế cùng làm ăn và mở cửa ra thế giới → sản xuất bùng nổ ngay lập tức.",
    tldr: "Đại hội VI (1986) khởi xướng Đổi mới, trọng tâm là xóa bao cấp và thực hiện 3 chương trình kinh tế lớn.",
    trapWarning: "Mô hình 'Kinh tế thị trường định hướng XHCN' chính thức xác lập từ Đại hội IX (2001), không phải Đại hội VI.",
  },

  // --- HCM202 (Tư tưởng Hồ Chí Minh) ---
  "HCM202-C3-01": {
    story: "Đối với Hồ Chí Minh, 'độc lập' không phải chỉ có lá cờ bay trên giấy trong khi dân vẫn đói rét. Độc lập thật sự là dân phải được ăn no, mặc ấm, được đi học và tự quyết vận mệnh nước mình — nếu không, độc lập chẳng có nghĩa lý gì.",
    tldr: "Độc lập dân tộc phải gắn liền với tự do, cơm no áo ấm và hạnh phúc của nhân dân, gắn với thống nhất toàn vẹn lãnh thổ.",
    trapWarning: "Hồ Chí Minh khẳng định cách mạng thuộc địa có thể chủ động thắng lợi TRƯỚC cách mạng vô sản ở chính quốc.",
  },
  "HCM202-C4-01": {
    story: "Một ngôi nhà muốn không bị sập phải giữ vững cây cột cái. Với Hồ Chí Minh, Đảng cầm quyền giống như người lái đò: muốn chèo vững qua thác ghềnh thì phải luôn tự kiểm điểm (tự phê bình và phê bình), trong sạch, không xa dân và tuyệt đối không sa vào tham ô, quan liêu.",
    tldr: "Đảng Cộng sản Việt Nam là đạo đức, là văn minh; cán bộ là 'công bộc của dân', không phải 'quan cách mạng'.",
    trapWarning: "Bản chất giai cấp công nhân của Đảng quyết định bởi nền tảng Mác – Lênin và mục tiêu đường lối, KHÔNG phải tỷ lệ % đảng viên là công nhân.",
  },
  "HCM202-C5-01": {
    story: "Một đôi đũa dễ bị bẻ gãy, nhưng cả bó đũa thì không ai bẻ nổi. Đại đoàn kết dân tộc theo Hồ Chí Minh là 'bó đũa chiến lược' lâu dài, ai có lòng yêu nước (dù trước kia lầm đường) cũng đều trân trọng quy tụ về cùng một nhà.",
    tldr: "Đại đoàn kết dân tộc là chiến lược lâu dài quyết định thành công của cách mạng, lấy liên minh công – nông – trí làm nền tảng.",
    trapWarning: "Đại đoàn kết là chiến lược xuyên suốt, tuyệt đối KHÔNG phải sách lược nhất thời để dùng lúc khó khăn.",
  },
  "HCM202-C6-02": {
    story: "Người có tài mà không có đức giống như xe đua chạy siêu nhanh nhưng hỏng phanh → càng chạy nhanh càng dễ gây tai nạn. Vì thế Bác dặn người cách mạng phải lấy đạo đức làm gốc ('Trung với nước, hiếu với dân', 'Cần, kiệm, liêm, chính') và rèn luyện hằng ngày như rửa mặt mỗi sáng.",
    tldr: "Đạo đức là gốc của người cách mạng; phải nói đi đôi với làm, nêu gương và tu dưỡng suốt đời.",
    trapWarning: "Chú ý sự đổi mới: Bác chuyển 'trung với vua, hiếu với cha mẹ' thành 'TRUNG VỚI NƯỚC, HIẾU VỚI DÂN'.",
  },

  // --- MLN131 (Chủ nghĩa xã hội khoa học) ---
  "MLN131-C2-01": {
    story: "Trong một nhà máy công nghiệp hiện đại, mỗi công nhân chỉ làm một công đoạn trong dây chuyền khổng lồ — nếu 1 khâu nghỉ là cả dây chuyền dừng. Chính môi trường làm việc gắn kết, kỷ luật cao đó rèn cho giai cấp công nhân tính tổ chức và sức mạnh tiên phong hơn hẳn nông dân làm ăn riêng lẻ.",
    tldr: "Giai cấp công nhân là đại biểu cho lực lượng sản xuất tiên tiến, có kỷ luật và tinh thần cách mạng triệt để nhất.",
    trapWarning: "Chất lượng giai cấp công nhân đo bằng TRÌNH ĐỘ TRƯỞNG THÀNH VỀ Ý THỨC CHÍNH TRỊ, không phải chỉ bằng tay nghề hay kỷ luật.",
  },
  "MLN131-C3-02": {
    story: "Xây một ngôi nhà mới ngay trên nền đất cũ không thể bấm nút là xong trong 1 đêm: vừa phải dỡ dần tường cũ vừa xây tường mới, nên trong thời gian thi công sẽ thấy vật liệu cũ và mới nằm xen kẽ nhau. Thời kỳ quá độ lên CNXH cũng hệt như vậy!",
    tldr: "Thời kỳ quá độ là chặng chuyển tiếp tất yếu, nơi cái cũ (nhiều thành phần kinh tế, tư tưởng cũ) và cái mới đan xen, đấu tranh với nhau.",
    trapWarning: "Việt Nam 'bỏ qua chế độ TBCN' nghĩa là bỏ qua sự THỐNG TRỊ của nó, KHÔNG phải xóa sạch hay bỏ qua khoa học – công nghệ của nhân loại.",
  },
  "MLN131-C4-02": {
    story: "Dân chủ hiểu đơn giản là 'quyền lực thuộc về tay người dân' (dân là chủ). Ở nền dân chủ XHCN, người dân vừa trực tiếp tham gia bàn bạc, bầu cử, vừa giám sát cơ quan nhà nước thực thi pháp luật để bảo vệ lợi ích của đa số nhân dân lao động.",
    tldr: "Dân chủ XHCN vừa là mục tiêu, vừa là động lực, mang bản chất giai cấp công nhân và có tính nhân dân rộng rãi.",
    trapWarning: "Dân chủ XHCN thực hiện nhất nguyên chính trị dưới sự lãnh đạo duy nhất của Đảng Cộng sản, KHÔNG phải đa nguyên đa đảng.",
  },
  "MLN131-C6-02": {
    story: "54 dân tộc Việt Nam giống như 54 loài hoa mọc xen kẽ nhau trong cùng một khu vườn: mỗi loài có màu sắc, mùi hương riêng (bản sắc văn hóa riêng) nhưng rễ đan chặt vào nhau, cùng hưởng chung ánh nắng và bảo vệ mảnh vườn chung.",
    tldr: "54 dân tộc Việt Nam cư trú xen kẽ, đoàn kết truyền thống, đa dạng văn hóa trong thống nhất quốc gia.",
    trapWarning: "Việt Nam KHÔNG có dân tộc nào cư trú biệt lập thành vùng lãnh thổ khép kín riêng biệt.",
  },
  "MLN131-C7-01": {
    story: "Gia đình giống như 'tế bào sống' của cơ thể xã hội: mỗi tế bào khỏe mạnh, yêu thương và giáo dục con cái đàng hoàng thì cả cơ thể xã hội mới vững mạnh, văn minh.",
    tldr: "Gia đình là tế bào của xã hội với 4 chức năng cơ bản: tái sản xuất con người, nuôi dưỡng – giáo dục, kinh tế – tiêu dùng, và thỏa mãn nhu cầu tâm sinh lý.",
    trapWarning: "Chức năng ĐẶC THÙ chỉ riêng gia đình mới có (không tổ chức xã hội nào thay thế được) là tái sản xuất ra con người.",
  },

  // --- ITE302c (Ethics in IT & AI) ---
  "deontology": {
    story: "Mẹ dặn: 'Không bao giờ được nói dối!'. Bạn làm vỡ cốc, dù nói thật có thể bị mắng nhưng bạn vẫn nhận lỗi vì biết nói dối là vi phạm nguyên tắc đạo đức. Với Kant, nghĩa vụ và luật lệ là tuyệt đối, không được gian lận dù kết quả có ra sao.",
    tldr: "Làm việc đúng bổn phận và luật lệ; không bao giờ lấy con người làm công cụ lợi dụng.",
    trapWarning: "Dễ nhầm với Vị lợi (Utilitarianism): Kant không quan tâm kết quả có lợi hay hại, chỉ quan tâm hành động có đúng luật không.",
  },
  "utilitarianism": {
    story: "Bác tài xế xe cứu hỏa bật còi hú inh ỏi lúc nửa đêm làm 10 người thức giấc, nhưng xe kịp đưa bệnh nhân đến bệnh viện cứu sống 1 mạng người → Hành động đó đúng vì tạo ra lợi ích lớn nhất cho số đông.",
    tldr: "Hành động đúng là hành động đem lại hạnh phúc/lợi ích nhiều nhất cho nhiều người nhất.",
    trapWarning: "Chỉ nhìn vào kết quả tổng thể, đôi khi có thể bỏ qua quyền lợi chính đáng của người thiểu số.",
  },
  "strict-liability": {
    story: "Bạn làm ra chiếc ván trượt điện thông minh bán cho bạn hàng xóm. Dù bạn đã kiểm tra 100 lần không thấy lỗi, nhưng khi bạn hàng xóm trượt thì ván bị chập điện gây ngã trầy chân → Theo luật, bạn vẫn phải đền tiền băng bó vì sản phẩm của bạn gây thiệt hại.",
    tldr: "Phải chịu trách nhiệm bồi thường khi sản phẩm bị lỗi gây hại, bất kể bạn có cố ý hay không.",
    trapWarning: "Người kiện không cần chứng minh bạn bất cẩn, chỉ cần chứng minh món đồ bị lỗi làm họ bị thương.",
  },
  "whistleblowing": {
    story: "Bạn làm việc ở xưởng bánh và phát hiện bác quản lý lén dùng sữa hết hạn để làm kem. Bạn đã khuyên can nhưng bác không nghe → Bạn quyết định báo ngay cho chú công an an toàn thực phẩm để bảo vệ sức khỏe các em nhỏ.",
    tldr: "Dũng cảm tố cáo hành vi sai trái, nguy hiểm của nội bộ công ty ra ngoài vì an toàn cộng đồng.",
    trapWarning: "Tố cáo vì lợi ích chung khác với việc trả thù cá nhân hay bán bí mật công ty lấy tiền.",
  },
  "copyright-patent": {
    story: "Bạn vẽ một bức tranh Doraemon tuyệt đẹp → Bạn tự động có Bản quyền (Copyright), ai in lên áo bán phải xin phép bạn. Còn nếu bạn phát minh ra cái Bút tự động viết chính tả → Bạn phải đi đăng ký Bằng sáng chế (Patent) để độc quyền bán trong 20 năm.",
    tldr: "Copyright bảo vệ tác phẩm thể hiện (văn bản, tranh, code). Patent bảo vệ phát minh kỹ thuật mới.",
    trapWarning: "Bản quyền không bảo hộ ý tưởng chung chung, chỉ bảo hộ bài viết/bức vẽ/mã code cụ thể.",
  },
  "selection-bias": {
    story: "Bạn muốn biết cả trường thích ăn kem sô-cô-la hay dâu, nhưng bạn chỉ vào phòng tập của đội bóng rổ gồm 10 bạn toàn thích ăn sô-cô-la để hỏi → Kết quả khảo sát bị lệch vì nhóm bạn hỏi không đại diện cho toàn bộ học sinh trong trường.",
    tldr: "Mẫu thu thập dữ liệu bị lệch, không đại diện công bằng cho toàn thể quần thể.",
    trapWarning: "Mô hình AI học dữ liệu lệch sẽ đưa ra quyết định thiên vị bất công cho các nhóm khác.",
  },

  // --- PRM393 (Mobile Development) ---
  "PRM393-CH01": {
    story: "Màn hình điện thoại giống như một sân khấu kịch: Khi bạn mở app, sân khấu dựng màn (`onCreate`); bạn đang xem kịch mà có điện thoại gọi tới, màn kịch tạm dừng (`onPause`); nghe xong quay lại thì kịch diễn tiếp (`onResume`).",
    tldr: "Vòng đời ứng dụng (Lifecycle) giúp app quản lý bộ nhớ và pin nhịp nhàng khi người dùng chuyển đổi app.",
    trapWarning: "Không giải phóng tài nguyên khi app bị ẩn (`onStop`/`onDestroy`) sẽ làm máy bị nóng và hết pin nhanh.",
  },
  "PRM393-CH02": {
    story: "Bạn có danh sách 10.000 bài hát nhưng màn hình chỉ hiển thị được 6 bài một lúc. Thay vì vẽ cả 10.000 cái khung làm máy bị đơ (lag), app chỉ tạo ra 7 cái khung và khi bạn vuốt xuống, khung vừa biến mất ở trên sẽ bay xuống dưới để đựng bài hát mới.",
    tldr: "RecyclerView tái chế khung nhìn để cuộn danh sách siêu mượt mà không tốn RAM điện thoại.",
    trapWarning: "Dùng ScrollView chứa danh sách quá dài sẽ khiến app bị văng (Crash Out of Memory).",
  },
};

export function getSimpleConceptExample(concept?: Knowledge, _subjectId?: string): ConceptExample {
  if (!concept) {
    return {
      story: "Hãy liên hệ khái niệm này với một đồ vật hoặc tình huống quen thuộc quanh bạn để nhớ lâu hơn.",
      tldr: "Nắm chắc từ khóa cốt lõi để làm bài nhanh và chuẩn xác.",
    };
  }

  const titleLower = concept.title.toLowerCase();

  // 1. Check direct concept ID or chapter ID matches
  if (CURATED_EXAMPLES[concept.id]) {
    return { ...CURATED_EXAMPLES[concept.id], isCurated: true };
  }
  if (CURATED_EXAMPLES[concept.chapterId]) {
    return { ...CURATED_EXAMPLES[concept.chapterId], isCurated: true };
  }

  // 2. Check domain-specific keyword matches
  if (titleLower.includes("deontology") || titleLower.includes("kant") || titleLower.includes("categorical imperative")) {
    return { ...CURATED_EXAMPLES["deontology"], isCurated: true };
  }
  if (titleLower.includes("utilitarian") || titleLower.includes("vị lợi") || titleLower.includes("consequential")) {
    return { ...CURATED_EXAMPLES["utilitarianism"], isCurated: true };
  }
  if (titleLower.includes("strict liability") || titleLower.includes("trách nhiệm nghiêm ngặt")) {
    return { ...CURATED_EXAMPLES["strict-liability"], isCurated: true };
  }
  if (titleLower.includes("whistleblow") || titleLower.includes("tố giác")) {
    return { ...CURATED_EXAMPLES["whistleblowing"], isCurated: true };
  }
  if (titleLower.includes("copyright") || titleLower.includes("patent") || titleLower.includes("sở hữu trí tuệ") || titleLower.includes("trade secret")) {
    return { ...CURATED_EXAMPLES["copyright-patent"], isCurated: true };
  }
  if (titleLower.includes("bias") || titleLower.includes("định kiến") || titleLower.includes("selection")) {
    return { ...CURATED_EXAMPLES["selection-bias"], isCurated: true };
  }
  if (titleLower.includes("độc quyền") || titleLower.includes("tư bản tài chính")) {
    return { ...CURATED_EXAMPLES["MLN122-C4-01"], isCurated: true };
  }
  if (titleLower.includes("cách mạng công nghiệp")) {
    return { ...CURATED_EXAMPLES["MLN122-C6-01"], isCurated: true };
  }
  if (titleLower.includes("tích lũy tư bản") || titleLower.includes("tư bản cố định")) {
    return { ...CURATED_EXAMPLES["MLN122-C3-04"], isCurated: true };
  }
  if (titleLower.includes("quy luật giá trị") || titleLower.includes("cơ chế thị trường")) {
    return { ...CURATED_EXAMPLES["MLN122-C2-02"], isCurated: true };
  }
  if (titleLower.includes("thặng dư") || titleLower.includes("tư bản") || titleLower.includes("tiền công")) {
    return { ...CURATED_EXAMPLES["MLN111-CH03"], isCurated: true };
  }
  if (titleLower.includes("hàng hóa") || titleLower.includes("tiền tệ")) {
    return { ...CURATED_EXAMPLES["MLN111-CH02"], isCurated: true };
  }
  if (titleLower.includes("chất") && titleLower.includes("lượng")) {
    return { ...CURATED_EXAMPLES["MLN122-CH02"], isCurated: true };
  }
  if (titleLower.includes("vật chất") || titleLower.includes("ý thức")) {
    return { ...CURATED_EXAMPLES["MLN122-CH01"], isCurated: true };
  }
  if (titleLower.includes("đại đoàn kết")) {
    return { ...CURATED_EXAMPLES["HCM202-C5-01"], isCurated: true };
  }
  if (titleLower.includes("đạo đức")) {
    return { ...CURATED_EXAMPLES["HCM202-C6-02"], isCurated: true };
  }
  if (titleLower.includes("quá độ")) {
    return { ...CURATED_EXAMPLES["MLN131-C3-02"], isCurated: true };
  }
  if (titleLower.includes("dân chủ xã hội chủ nghĩa")) {
    return { ...CURATED_EXAMPLES["MLN131-C4-02"], isCurated: true };
  }
  if (titleLower.includes("gia đình")) {
    return { ...CURATED_EXAMPLES["MLN131-C7-01"], isCurated: true };
  }
  if (titleLower.includes("dân tộc") && concept.id.startsWith("MLN131")) {
    return { ...CURATED_EXAMPLES["MLN131-C6-02"], isCurated: true };
  }
  if (titleLower.includes("giai cấp công nhân") && concept.id.startsWith("MLN131")) {
    return { ...CURATED_EXAMPLES["MLN131-C2-01"], isCurated: true };
  }
  if (titleLower.includes("đổi mới") && concept.id.startsWith("VNR202")) {
    return { ...CURATED_EXAMPLES["VNR202-C6-01"], isCurated: true };
  }
  if (titleLower.includes("sản xuất") || titleLower.includes("lao động")) {
    return { ...CURATED_EXAMPLES["MLN111-CH01"], isCurated: true };
  }
  if (titleLower.includes("activity") || titleLower.includes("lifecycle") || titleLower.includes("fragment")) {
    return { ...CURATED_EXAMPLES["PRM393-CH01"], isCurated: true };
  }
  if (titleLower.includes("recycler") || titleLower.includes("list") || titleLower.includes("adapter")) {
    return { ...CURATED_EXAMPLES["PRM393-CH02"], isCurated: true };
  }

  // Dynamic contextual fallback example from concept summary
  const firstSummary = concept.summary[0] || "";
  const firstTrap = concept.traps[0] || "";

  return {
    story: `Tưởng tượng trong cuộc sống hàng ngày: Khi bạn áp dụng "${concept.title.split(" (")[0]}", bạn đang thực hiện quy tắc: ${firstSummary.replace(/^[•\-*]\s*/, "")}`,
    tldr: `Chìa khóa ghi nhớ: Gắn liền "${concept.title.split(" (")[0]}" với đúng định nghĩa thực tế trên.`,
    trapWarning: firstTrap ? `Lưu ý bẫy: ${firstTrap}` : undefined,
    isCurated: false,
  };
}
