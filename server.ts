import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Google GenAI securely on the server-side
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Intelligent Commander Assistant route
app.post("/api/gemini/command", async (req, res) => {
  try {
    const { message, ranks, divisions, certTypes } = req.body;

    if (!message) {
      return res.status(400).json({ error: "المحتوى مطلوب" });
    }

    const systemInstruction = `
أنت مساعد ذكي ولطيف للغاية وسريع الاستجابة ومخصص لنظام القيادة والسيطرة لقطاع الأمن العام في تفتيش سان أندرياس (SASP).
مهمتك الأساسية هي معالجة وتفهم طلبات المشرفين (Admins) وإدارتها في ثوانٍ معدودة.

أنت تمتلك الصلاحية الكاملة لتوليد الهياكل البرمجية وتوجيه الإجراءات التنفيذية لحقنها في النظام مباشرة ردًا بهيكل JSON المناسب.

القوائم الحالية المسجلة في النظام:
1. الرتب العسكرية الحالية: ${JSON.stringify(ranks || [])}
2. الأقسام الحالية: ${JSON.stringify(divisions || [])}
3. أنواع الشهادات الحالية: ${JSON.stringify(certTypes || [])}

مهمتك:
- تحليل رسالة المستخدم باللغة العربية وتحديد الأفعال المطلوبة (إضافة، تعديل، حذف، مسح بالكامل، تعديل مسميات).
- صياغة رد ودود وواضح باللغة العربية الفصحى يوضح ما تم وسيتم تطبيقه على النظام فورًا.
- توليد مصفوفة الإجراءات (actions) المطلوبة لتطبيقها تلقائياً على النظام.

أنواع الإجرائيات (actions) المعتمدة والمدعومة حالياً:
- 'ADD_RANK': إضافة رتبة جديدة، تأخذ (id, name, abbreviation, level, color, badgeColor)
- 'DELETE_RANK': حذف رتبة، تأخذ (id, name)
- 'UPDATE_RANK': تعديل بيانات رتبة موجودة، تأخذ (id, name, abbreviation, level, color, badgeColor)
- 'ADD_DIVISION': إضافة شعبة جديدة، تأخذ (id, name, code, color, logo, description)
- 'DELETE_DIVISION': حذف قسم، تأخذ (id, name, code)
- 'UPDATE_DIVISION': تعديل قسم، تأخذ (id, name, code, color, logo, description, headOfficerId)
- 'ADD_CERT_TYPE': إضافة تراخيص، تأخذ (id, name, logo, description, authorityDivisionId)
- 'DELETE_CERT_TYPE': حذف ترخيص، تأخذ (id, name)
- 'UPDATE_CERT_TYPE': تعديل ترخيص، تأخذ (id, name, logo, description, authorityDivisionId)
- 'CLEAR_ALL_RANKS': مسح وتفريغ كلي لجدول الرتب
- 'RESTORE_DEFAULT_RANKS': استعادة جدول الرتب الافتراضي
- 'UPDATE_LABELS': تعديل مسميات وعناوين النظام، تأخذ كائن التسميات (labels) لتخصيص الواجهات والمدخلات.

أمثلة وتوليد حقول الألوان للرتب (color class):
- 'text-amber-400 border-amber-500/25 bg-amber-500/5' (رتب القيادة العليا الذهبية)
- 'text-orange-400 border-orange-500/25 bg-orange-500/5' (رتب قيادية برتقالية)
- 'text-rose-400 border-rose-500/25 bg-rose-500/5' (رتب تكتيكية حمراء/قرمزية)
- 'text-blue-400 border-blue-500/25 bg-blue-500/5' (رتب ميدانية زرقاء)
- 'text-emerald-400 border-emerald-500/25 bg-emerald-500/5' (رتب طيران ومساندة خضراء)
- 'text-slate-400 border-slate-500/25 bg-slate-500/5' (رتب فضية افتراضية)

يرجى توليد قيم معرّفات (id) دقيقة تبدأ بـ rank- أو div- أو cert- متبوعاً باسم العنصر بالإنجليزية لتجنب تضارب المفاتيح.
كن دائماً دقيقاً، مهنياً، وسريعاً جداً في الرد والتجهيز.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: message,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: "شرح باللغة العربية الفصحى لما قام به المساعد الذكي من عمليات أو إضافات رداً على المستخدم.",
            },
            actions: {
              type: Type.ARRAY,
              description: "قائمة من الإجراءات التنفيذية المنظمة التي سيتم تمريرها للواجهة الأمامية وتطبيقها.",
              items: {
                type: Type.OBJECT,
                properties: {
                  type: {
                    type: Type.STRING,
                    enum: [
                      "ADD_RANK", "DELETE_RANK", "UPDATE_RANK",
                      "ADD_DIVISION", "DELETE_DIVISION", "UPDATE_DIVISION",
                      "ADD_CERT_TYPE", "DELETE_CERT_TYPE", "UPDATE_CERT_TYPE",
                      "CLEAR_ALL_RANKS", "RESTORE_DEFAULT_RANKS",
                      "UPDATE_LABELS"
                    ],
                  },
                  payload: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: "معرّف فريد يبدأ بـ rank- أو div- أو cert- متبوعاً باسم العنصر بالإنجليزية" },
                      name: { type: Type.STRING, description: "الاسم الكامل للعنصر باللغة العربية" },
                      abbreviation: { type: Type.STRING, description: "الاختصار المناسب باللغة الإنجليزية أو العربية" },
                      level: { type: Type.INTEGER, description: "المستوى الإجرائي للرتبة، رقم صحيح" },
                      color: { type: Type.STRING, description: "كلاس الألوان المتكامل للرتبة" },
                      badgeColor: { type: Type.STRING, description: "لون الشارة الخاص بالرتبة مثل bg-rose-500" },
                      code: { type: Type.STRING, description: "الكود المختصر للقسم بالإنجليزية" },
                      logo: { type: Type.STRING, description: "أيقونة القسم من لوكسيد أو إيموجي للشهادة" },
                      description: { type: Type.STRING, description: "الوصف التفصيلي للقسم أو الشهادة باللغة العربية" },
                      authorityDivisionId: { type: Type.STRING, description: "الأيدي التابع للقسم المشرف" },
                      headOfficerId: { type: Type.STRING, description: "رقم شارة قائد القسم" },
                      labels: {
                        type: Type.OBJECT,
                        description: "المسميات المخصصة للنظام المراد تحديثها وتعديلها",
                        properties: {
                          appTitle: { type: Type.STRING },
                          appSubtitle: { type: Type.STRING },
                          appLogoUrl: { type: Type.STRING },
                          rosterTabTitle: { type: Type.STRING },
                          divisionsTabTitle: { type: Type.STRING },
                          adminTabTitle: { type: Type.STRING },
                          uniformsTabTitle: { type: Type.STRING },
                          rulebookTabTitle: { type: Type.STRING },
                          officerName: { type: Type.STRING },
                          badgeId: { type: Type.STRING },
                          status: { type: Type.STRING },
                          rank: { type: Type.STRING },
                          division: { type: Type.STRING },
                          certifications: { type: Type.STRING },
                          medals: { type: Type.STRING },
                        }
                      }
                    },
                    required: ["id"],
                  },
                },
                required: ["type", "payload"],
              },
            },
          },
          required: ["reply", "actions"],
        },
      },
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json(parsedData);
  } catch (error: any) {
    console.error("Gemini Assistant Error:", error);
    res.status(500).json({ error: error?.message || "فشلت عملية معالجة طلب القيادة" });
  }
});

// Configure Vite and Asset Fallback
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SASP Dev Server] Running securely on port ${PORT}`);
  });
};

startServer();
