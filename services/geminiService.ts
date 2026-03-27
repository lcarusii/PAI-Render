
import { GoogleGenAI } from "@google/genai";
import { AIAspectRatio, AIConfig, AIResolution } from "../types";

// --- Image Processing Utilities ---

const stripDataUrl = (dataUrl: string) => {
  return dataUrl.replace(/^data:image\/(png|jpeg|webp);base64,/, '');
};

const getBase64SizeInBytes = (base64Str: string) => {
    // Remove header if present
    const base64 = base64Str.indexOf(',') !== -1 ? base64Str.split(',')[1] : base64Str;
    return (base64.length * 3) / 4 - (base64.indexOf('=') > 0 ? (base64.length - base64.indexOf('=')) : 0);
};

const processImage = (base64Str: string, aspectRatio: AIAspectRatio, maxSizeBytes = 10 * 1024 * 1024): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      let targetW = img.width;
      let targetH = img.height;

      // 1. Calculate Crop Dimensions based on Aspect Ratio
      if (aspectRatio === '1:1') {
        const min = Math.min(img.width, img.height);
        targetW = min;
        targetH = min;
      } else if (aspectRatio === '4:3') {
         if (img.width / img.height > 4/3) {
             targetH = img.height;
             targetW = targetH * (4/3);
         } else {
             targetW = img.width;
             targetH = targetW / (4/3);
         }
      } else if (aspectRatio === '16:9') {
        if (img.width / img.height > 16/9) {
            targetH = img.height;
            targetW = targetH * (16/9);
        } else {
            targetW = img.width;
            targetH = targetW / (16/9);
        }
      } else if (aspectRatio === '9:16') {
         if (img.width / img.height > 9/16) {
             targetH = img.height;
             targetW = targetH * (9/16);
         } else {
             targetW = img.width;
             targetH = targetW / (9/16);
         }
      }

      // 2. Crop Center
      const srcX = (img.width - targetW) / 2;
      const srcY = (img.height - targetH) / 2;

      // 3. Initial Resize Constraint (Max 4K to prevent browser crashes, but allow high detail)
      const MAX_DIMENSION = 4096;
      let finalW = targetW;
      let finalH = targetH;
      
      if (finalW > MAX_DIMENSION || finalH > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / finalW, MAX_DIMENSION / finalH);
          finalW = Math.round(finalW * ratio);
          finalH = Math.round(finalH * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = finalW;
      canvas.height = finalH;
      const ctx = canvas.getContext('2d');
      
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, finalW, finalH);
        ctx.drawImage(img, srcX, srcY, targetW, targetH, 0, 0, finalW, finalH);
      }
      
      // 4. Compress to fit size limit
      let quality = 0.95;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      
      // Simple iterative compression if too large
      while (getBase64SizeInBytes(dataUrl) > maxSizeBytes && quality > 0.5) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      
      // If still too big, force scale down
      if (getBase64SizeInBytes(dataUrl) > maxSizeBytes) {
           const scaleCanvas = document.createElement('canvas');
           scaleCanvas.width = finalW * 0.7;
           scaleCanvas.height = finalH * 0.7;
           const sCtx = scaleCanvas.getContext('2d');
           if (sCtx) sCtx.drawImage(canvas, 0, 0, scaleCanvas.width, scaleCanvas.height);
           dataUrl = scaleCanvas.toDataURL('image/jpeg', 0.8);
      }

      resolve(dataUrl);
    };
    img.onerror = () => {
      console.warn("Failed to process image, using original.");
      resolve(base64Str);
    };
  });
};

const resizeRefImage = (base64Str: string, maxSizeBytes = 5 * 1024 * 1024): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        
        // Relaxed dimensions for reference images too
        const MAX_DIMENSION = 2048; 
  
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
  
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
        }
        
        let quality = 0.85;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        while (getBase64SizeInBytes(dataUrl) > maxSizeBytes && quality > 0.5) {
            quality -= 0.1;
            dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        resolve(dataUrl);
      };
      img.onerror = () => resolve(base64Str);
    });
  };

const TYPOGRAPHY_GUARD = `
【文字与Logo强约束（最高优先级）】
1) 必须严格保留原图中所有文字内容、字形、字重、字号、字间距、行距、排版位置与方向，不得改写、翻译、替换、增删。
2) 所有品牌名、产品名、英文单词、数字、符号必须与原图完全一致，禁止出现错别字、乱码、伪字形。
3) 只允许提升清晰度与真实材质质感，不允许重绘文字本体。
4) 若无法保证文字完全正确，则保持原文字区域不变，不要生成新文字。
`;

// --- Volcengine (Ark) Logic ---

const generateVolcengineImage = async (
    sceneImage: string,
    refImages: string[],
    prompt: string,
    aspectRatio: AIAspectRatio,
    resolution: AIResolution,
    config: AIConfig
): Promise<string> => {
    if (!config.volcApiKey || !config.volcEndpointId) {
        throw new Error("请提供火山引擎 API Key 和 Endpoint ID (Model)");
    }

    // Allow custom base URL, default to official
    const baseUrl = config.volcBaseUrl || "https://ark.cn-beijing.volces.com/api/v3";
    const url = `${baseUrl.replace(/\/+$/, '')}/images/generations`;
    const normalizedScene = stripDataUrl(sceneImage);
    const sceneAsDataUrl = sceneImage.startsWith('data:image/')
      ? sceneImage
      : `data:image/jpeg;base64,${normalizedScene}`;
    
    // Append Aspect Ratio to prompt to guide the model
    let arSuffix = "";
    if (aspectRatio === '16:9') arSuffix = " 16:9";
    else if (aspectRatio === '9:16') arSuffix = " 9:16";
    else if (aspectRatio === '4:3') arSuffix = " 4:3";

    // Map Aspect Ratio + Resolution to actual output size.
    // Previously this was fixed at ~1K and ignored the selected resolution.
    const sizeByAspectAndResolution: Record<AIAspectRatio, Record<AIResolution, string>> = {
      '1:1': { '1k': '1024x1024', '2k': '2048x2048', '4k': '4096x4096' },
      '4:3': { '1k': '1024x768', '2k': '2048x1536', '4k': '4096x3072' },
      '16:9': { '1k': '1280x720', '2k': '2560x1440', '4k': '3840x2160' },
      '9:16': { '1k': '720x1280', '2k': '1440x2560', '4k': '2160x3840' }
    };
    const size = sizeByAspectAndResolution[aspectRatio][resolution];

    // Construct payload
    // Note: Seedream requires 'image' to be an array of strings (raw base64)
    const payload = {
        model: config.volcEndpointId,
        prompt: `${prompt}
${TYPOGRAPHY_GUARD}
输出要求：清晰锐利，细节完整，避免发糊与过度平滑。目标分辨率 ${resolution.toUpperCase()}。${arSuffix}`,
        image: [sceneAsDataUrl],
        size: size, 
        watermark: false
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${config.volcApiKey}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const txt = await response.text();
            
            // Check for CORS or Network errors that might return 0 status or be caught below
            if (response.status === 401) throw new Error("火山引擎认证失败：API Key 无效");
            if (response.status === 400) throw new Error(`请求参数错误 (400): ${txt}`);
            
            throw new Error(`Volcengine Error: ${response.status} - ${txt}`);
        }

        const data = await response.json();
        
        // Expect: { data: [{ url: "..." }] }
        if (data.data && data.data.length > 0 && data.data[0].url) {
            return data.data[0].url;
        }

        throw new Error(`火山引擎返回数据格式异常: ${JSON.stringify(data)}`);
    } catch (error: any) {
        if (error.message && (error.message.includes("Failed to fetch") || error.message.includes("NetworkError"))) {
             throw new Error("网络请求失败 (Failed to fetch)。\n原因可能是：\n1. 浏览器跨域限制 (CORS)。请尝试配置代理或使用支持 CORS 的中转地址。\n2. API 地址不可访问。");
        }
        throw error;
    }
};


// --- OpenAI Compatible Logic ---

const generateOpenAIImage = async (
    sceneImage: string,
    refImages: string[],
    prompt: string,
    config: AIConfig
): Promise<string> => {
    const baseUrl = config.openaiBaseUrl || "https://api.yyds168.net/v1";
    const apiKey = config.openaiApiKey;
    const model = config.openaiModel || "gpt-4o";

    if (!apiKey) throw new Error("缺少 OpenAI API Key");

    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    // Construct Messages
    // 1. Text Prompt
    const contentParts: any[] = [{
        type: "text",
        text: `任务：将附带的3D白模草图渲染为写实风格包装图。
详细要求：${prompt}
${TYPOGRAPHY_GUARD}
补充：如果文字区域难以重建，请优先保持原文字区域，不要生成新字。`
    }];

    // 2. Scene Image (Base64 URL)
    contentParts.push({
        type: "image_url",
        image_url: { url: sceneImage }
    });

    // 3. Reference Images
    refImages.forEach(img => {
        contentParts.push({
            type: "image_url",
            image_url: { url: img }
        });
    });

    const payload = {
        model: model,
        messages: [
            {
                role: "user",
                content: contentParts
            }
        ],
        max_tokens: 1024,
        stream: false
    };

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const txt = await response.text();
        throw new Error(`OpenAI API Error: ${response.status} - ${txt}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) throw new Error("API 返回内容为空");

    // Extract Image URL from Markdown [Image](url) or HTML <img src="url"> or just a raw URL
    const urlRegex = /(https?:\/\/[^\s\)]+)/g;
    const matches = content.match(urlRegex);

    if (matches && matches.length > 0) {
        // Return the first valid looking image link
        const imageLink = matches.find((m: string) => m.match(/\.(jpeg|jpg|png|webp)/i) || m.includes('cdn') || m.includes('oss'));
        if (imageLink) return imageLink;
        return matches[0]; // Fallback
    }
    
    // If no URL found, maybe it refused to generate
    throw new Error(`未在返回内容中找到图片链接。返回内容: ${content.substring(0, 100)}...`);
};

// --- Google Gemini Logic ---

const generateGeminiImage = async (
    sceneImage: string,
    refImages: string[],
    prompt: string,
    aspectRatio: AIAspectRatio,
    resolution: AIResolution,
    config: AIConfig
): Promise<string> => {
    // Initializing Gemini client exclusively with process.env.API_KEY as per guidelines
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const parts: any[] = [];
    const finalPrompt = `
      你是一位专业的3D产品摄影师 and 包装设计师。
      输入包含：
      1. 一张当前3D场景的白模或简单贴图预览（第一张图片）。
      2. (可选) 用户上传的参考风格图片。
      任务：基于当前3D场景的构图和几何结构，参考上传图片的风格，生成一张超写实、高分辨率的包装渲染图。
      细节描述：${prompt}
      要求：严格保持透视、角度和轮廓。材质质感真实。
      ${TYPOGRAPHY_GUARD}
    `;
    parts.push({ text: finalPrompt });

    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: stripDataUrl(sceneImage)
      }
    });

    for (const refImg of refImages) {
        parts.push({
            inlineData: {
                mimeType: 'image/jpeg',
                data: stripDataUrl(refImg)
            }
        });
    }

    // Using gemini-3.1-flash-image-preview for high-quality image generation tasks
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: { parts: parts },
      config: { 
        temperature: 0.7,
        imageConfig: {
          aspectRatio: aspectRatio === '1:1' ? '1:1' : 
                       aspectRatio === '4:3' ? '4:3' :
                       aspectRatio === '16:9' ? '16:9' :
                       aspectRatio === '9:16' ? '9:16' : '1:1',
          imageSize: resolution === '4k' ? '4K' : resolution === '2k' ? '2K' : '1K'
        }
      }
    });

    const resParts = response.candidates?.[0]?.content?.parts;
    
    if (resParts) {
      for (const part of resParts) {
        // Iterating through parts to find the inlineData (image) part as per guidelines
        if (part.inlineData && part.inlineData.data) {
           return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("Gemini 未生成图片，可能配额不足或请求被拒绝。");
};


// --- Main Handler ---

export const generateAIRender = async (
  sceneImageBase64: string,
  referenceImages: string[],
  prompt: string,
  aspectRatio: AIAspectRatio,
  resolution: AIResolution,
  config: AIConfig
): Promise<string> => {
  
  try {
    // 1. Pre-process images
    // Limit to 10MB (approx)
    const optimizedScene = await processImage(sceneImageBase64, aspectRatio, 10 * 1024 * 1024);
    const optimizedRefs = await Promise.all(referenceImages.map(img => resizeRefImage(img, 5 * 1024 * 1024)));

    // 2. Dispatch to Provider
    switch (config.provider) {
        case 'volcengine':
            return await generateVolcengineImage(optimizedScene, optimizedRefs, prompt, aspectRatio, resolution, config);
        case 'openai':
            return await generateOpenAIImage(optimizedScene, optimizedRefs, prompt, config);
        case 'gemini':
        default:
            return await generateGeminiImage(optimizedScene, optimizedRefs, prompt, aspectRatio, resolution, config);
    }

  } catch (error: any) {
    console.error("AI Render Error:", error);
    let msg = error.message || "生成失败。";
    
    if (msg.includes("429")) {
        msg = "配额超限 (Quota Exceeded)，请稍后重试或更换 Key。";
    }
    throw new Error(msg);
  }
};
