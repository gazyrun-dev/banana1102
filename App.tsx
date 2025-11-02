
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { ModeSelector } from './components/ModeSelector';
import { UploadSection } from './components/UploadSection';
import { PromptSection } from './components/PromptSection';
import { IllustrationSection } from './components/IllustrationSection';
import { HairStyleSection } from './components/HairStyleSection';
import { LookbookSection } from './components/LookbookSection';
import { ActionButtons } from './components/ActionButtons';
import { OutputSection } from './components/OutputSection';
import { Footer } from './components/Footer';
import { fileToBase64 } from './utils/fileUtils';
import { generateImage, generateImageFromText } from './services/geminiService';
import type { Theme, AppMode, UploadedImage, Prompt, OutputItem, QueueItem, ArtisticStyle, ArtisticStyleKey, IllustrationStyle, IllustrationStyleKey, HairStyle, HairStyleKey, FashionStyle, FashionStyleKey } from './types';

const API_CONCURRENCY_LIMIT = 2;

const ARTISTIC_STYLES: Record<ArtisticStyleKey, string> = {
  'oil': 'oil painting based on uploaded photo, focusing on the impasto textures, ridged brushstrokes, and layered pigments, all under bright natural daylight to reveal the depth and sheen of the paint. The background is softly blurred to keep the focus on the artwork\'s tactile texture, maintaining a minimalist and elegant aesthetic',
  'pencil': 'A hand-drawn, pencil-sketch style digital illustration of the uploaded image, with the face 99.99% identical to the reference photo. The artwork must follow the scene pose of the uploaded photo, drawn entirely in black and white. Use detailed pencil strokes, hatching, and cross-hatching to create depth and realism, without background color. The style should look elegant, classic, and artistic, like a good monochrome pencil drawing.',
  'watercolor': 'Create image of a watercolor painting uploaded photo. The artwork should be painted using a wet-on-dry watercolor technique on coarse, textured watercolor paper.  Use bright natural daylight, soft paper shadows, and maintain a minimalist, elegant composition.',
  'oriental': 'Oriental painting style design of the uploaded image, harmony of black and white, technique of permeating ink paper with brushstrokes texture, center margin, white background'
};

const CREATIVE_STYLE_PROMPTS: Prompt[] = [
    {
        id: 101,
        title: 'Cartoon',
        text: 'Create a dynamic close-up vector illustration of a photo attached. Thick, bold lines highlight strong facial features against a minimalist  background . An energetic and expressive atmosphere. Flat cell lighting, separate, thick blocks of color, no gradation. The faces and expressions match the photo.'
    },
    {
        id: 102,
        title: 'Caricature',
        text: 'create a bright, highly exaggerated digital painting caricature of a image uploaded, with dynamic, expressive, and high contrast Lighting'
    },
    {
        id: 103,
        title: 'Animation',
        text: 'Convert this photo into a Japanese watercolor animation character. Use soft watercolor-like backgrounds, gentle lines, and characteristic facial features with simple, expressive eyes typical of traditional Japanese animated films.'
    },
    {
        id: 104,
        title: 'Disney',
        text: 'Transform this photo into a Disney animation style. Bright, dreamy colors, and a fairytale-like atmosphere'
    }
];

const ILLUSTRATION_STYLES: Record<IllustrationStyleKey, string> = {
  'minimalist': 'Generate a modern, minimalist vector illustration with clean, thin lines and a limited, professional color palette, often using shades of blue and grey. The style should be flat and simple, suitable for corporate presentations or infographics. Focus on clarity and elegance with simplified characters and objects against a plain background.',
  'cartoon': 'Create a simple and modern vector illustration in a clean, illustrative style, inspired by contemporary anime and webtoons. The artwork should feature dynamic full-body characters with crisp outlines and a vibrant color palette. Use flat colors with minimal cel shading for a polished look. The background should be simple or white to keep the focus on the character.',
  'watercolor': 'Create a modern and simple vector-style illustration with the charming feel of a digital watercolor painting. The artwork should feature characters with clean, expressive line art. The coloring should be soft and blended, mimicking a watercolor wash, with a gentle and warm color palette. The background must be minimal or white, perhaps with a subtle abstract watercolor texture, to keep the focus entirely on the characters. The overall style should be elegant, clean, and illustrative, ideal for capturing gentle moments.',
  'graphic': 'Create a bold and modern flat-style vector graphic using geometric shapes, clean lines, and a vibrant, high-contrast color palette. The composition should be dynamic and balanced. This style avoids gradients and shadows, focusing on pure color and form, similar to contemporary graphic design and branding illustrations.',
};

const createHairStylePrompt = (style: string) => `Create a photorealistic virtual hairstyle preview. The person in the photo would like to see what they would look like with ${style} hair. It is essential that the person's face and the background remain completely unchanged. The new hairstyle should be applied naturally, matching the photo's lighting and quality. This is for a fashion and beauty application.`;
    
const HAIR_STYLE_PROMPTS: Record<HairStyleKey, string> = {
  'bang_short_bob': createHairStylePrompt('a short bob with bangs'),
  'shaggy_cut': createHairStylePrompt('a shaggy cut'),
  'chin_length_blunt_bob': createHairStylePrompt('a chin-length blunt bob'),
  'medium_length_c_curl_layered': createHairStylePrompt('a medium-length layered hair with C-curls'),
  'wavy_bob_without_bangs': createHairStylePrompt('a wavy bob without bangs'),
  'long_straight_with_bangs': createHairStylePrompt('long straight hair with bangs'),
  'long_wavy': createHairStylePrompt('long wavy hair'),
  'long_straight_one_length': createHairStylePrompt('long straight hair in one length')
};

const createFashionPrompt = (style: string) => `Create a photorealistic fashion lookbook image featuring the person (or people) from the uploaded photo. They should be styled in a ${style} outfit. The generated image should feature them in natural poses with realistic facial expressions, set against a new, visually appealing background that complements the fashion style. The identity of the person/people should be preserved.`;

const FASHION_STYLE_PROMPTS: Record<Extract<FashionStyleKey, 'vintage' | 'minimalist' | 'athleisure' | 'business_casual'>, string> = {
  'vintage': createFashionPrompt('vintage'),
  'minimalist': createFashionPrompt('minimalist'),
  'athleisure': createFashionPrompt('athleisure'),
  'business_casual': createFashionPrompt('business casual'),
};


const App: React.FC = () => {
    const [theme, setTheme] = useState<Theme>('light');
    const [mode, setMode] = useState<AppMode>('lookbook');
    const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
    const [vectorStyle, setVectorStyle] = useState<ArtisticStyle>('');
    const [selectedCreativeIds, setSelectedCreativeIds] = useState<number[]>([]);
    const [illustrationPrompt, setIllustrationPrompt] = useState('');
    const [selectedIllustrationStyle, setSelectedIllustrationStyle] = useState<IllustrationStyle>('');
    const [selectedHairStyle, setSelectedHairStyle] = useState<HairStyle>('');
    const [selectedFashionStyle, setSelectedFashionStyle] = useState<FashionStyle>('');
    const [fashionDirectInput, setFashionDirectInput] = useState('');
    const [fashionStyleImage, setFashionStyleImage] = useState<UploadedImage | null>(null);
    const [outputs, setOutputs] = useState<OutputItem[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);

    const nextId = useRef(0);
    const generationAbortController = useRef<AbortController | null>(null);
    const requestQueue = useRef<QueueItem[]>([]);
    const activeRequests = useRef(0);

    // Theme management
    useEffect(() => {
        const savedTheme = localStorage.getItem('everybanana-theme') as Theme | null;
        if (savedTheme) {
            setTheme(savedTheme);
        }
    }, []);

    useEffect(() => {
        document.body.className = `${theme}-mode antialiased`;
        localStorage.setItem('everybanana-theme', theme);
    }, [theme]);
    
    const processQueue = useCallback(async () => {
        if (activeRequests.current >= API_CONCURRENCY_LIMIT || requestQueue.current.length === 0 || !generationAbortController.current) {
            return;
        }

        activeRequests.current++;
        const item = requestQueue.current.shift();
        if (!item) {
             activeRequests.current--;
             return;
        }

        setOutputs(prev => prev.map(o => o.id === item.outputId ? { ...o, status: 'generating' } : o));

        try {
            let imageUrl: string;
            if (mode === 'illustrate') {
                if (!illustrationPrompt || !selectedIllustrationStyle) throw new Error("Prompt or style not selected.");
                const fullPrompt = `${illustrationPrompt}. ${ILLUSTRATION_STYLES[selectedIllustrationStyle]}`;
                imageUrl = await generateImageFromText(fullPrompt, generationAbortController.current.signal);
            } else {
                const sourceImage = uploadedImages.find(i => i.id === item.sourceImageId);
                if (!sourceImage) throw new Error("Source image not found.");

                let promptText = "";
                let imagesToProcess = [{ base64Data: sourceImage.base64Data, mimeType: sourceImage.mimeType }];
                
                if (mode === 'vector' && vectorStyle) {
                    promptText = ARTISTIC_STYLES[vectorStyle];
                } else if (mode === 'matrix') {
                    const matrixPrompt = CREATIVE_STYLE_PROMPTS.find(p => p.id === item.promptId);
                    if (matrixPrompt) promptText = matrixPrompt.text;
                } else if (mode === 'hairstyle' && selectedHairStyle) {
                    promptText = HAIR_STYLE_PROMPTS[selectedHairStyle];
                } else if (mode === 'lookbook' && selectedFashionStyle) {
                    if (selectedFashionStyle === 'direct_input') {
                        promptText = createFashionPrompt(fashionDirectInput);
                    } else if (selectedFashionStyle === 'upload_image') {
                        if (!fashionStyleImage) throw new Error("Style image not provided.");
                        promptText = `Follow these steps in order to create the final image using the two uploaded photos. The first photo contains the person, and the second photo is the style image containing the clothes.
1. From the style image, extract the clothing item(s). Make the background of the extracted clothing transparent.
2. Adjust the proportions of the clothes to make them look neat and well-fitting overall.
3. Render the clothes as a 3D-style product shot without any person. It is crucial to understand and accurately represent the product's pattern and material (e.g., cotton, linen, wool, silk, polyester, polyurethane, rayon, acrylic, nylon) with high detail and consistency. Pay close attention to the type, number, and location of any buttons on the clothes.
4. After processing the clothes, realistically dress the person from the first photo in the processed outfit. It is very important to preserve the person's identity, face, and body shape.
5. Finally, generate the complete image against a new, stylish, and fitting background that complements the fashion style.`;
                        imagesToProcess.push({ base64Data: fashionStyleImage.base64Data, mimeType: fashionStyleImage.mimeType });
                    } else if (selectedFashionStyle in FASHION_STYLE_PROMPTS) {
                        promptText = FASHION_STYLE_PROMPTS[selectedFashionStyle as keyof typeof FASHION_STYLE_PROMPTS];
                    }
                }
                
                if (!promptText) throw new Error("Prompt could not be determined for the selected mode and style.");

                imageUrl = await generateImage(imagesToProcess, promptText, generationAbortController.current.signal);
            }
            setOutputs(prev => prev.map(o => o.id === item.outputId ? { ...o, status: 'complete', imageUrl } : o));
        } catch (error: any) {
            if (error.name === 'AbortError') {
                 setOutputs(prev => prev.map(o => o.id === item.outputId ? { ...o, status: 'error', error: 'Cancelled by user.' } : o));
            } else {
                 setOutputs(prev => prev.map(o => o.id === item.outputId ? { ...o, status: 'error', error: error.message } : o));
            }
        } finally {
            activeRequests.current--;
            if (requestQueue.current.length === 0 && activeRequests.current === 0) {
                setIsGenerating(false);
            } else {
                processQueue();
            }
        }
    }, [uploadedImages, mode, vectorStyle, illustrationPrompt, selectedIllustrationStyle, selectedHairStyle, selectedFashionStyle, fashionDirectInput, fashionStyleImage]);


    const handleThemeToggle = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

    const handleModeChange = (newMode: AppMode) => {
        setMode(newMode);
        setOutputs([]);
    };

    const handleFilesAdd = async (files: FileList) => {
        const newImages: UploadedImage[] = [];
        for (const file of Array.from(files)) {
            try {
                const id = nextId.current++;
                const { base64, mimeType } = await fileToBase64(file);
                newImages.push({ id, file, base64Data: base64, mimeType });
            } catch (error) {
                console.error("Error processing file:", error);
            }
        }
        setUploadedImages(prev => [...prev, ...newImages]);
    };

    const handleImageRemove = (id: number) => setUploadedImages(prev => prev.filter(img => img.id !== id));
    
    const handleClearUploads = () => {
        setUploadedImages([]);
        setOutputs([]);
    };
    
    const handleStyleImageUpload = async (file: File) => {
        try {
            const id = nextId.current++;
            const { base64, mimeType } = await fileToBase64(file);
            setFashionStyleImage({ id, file, base64Data: base64, mimeType });
        } catch (error) {
            console.error("Error processing style image:", error);
            setFashionStyleImage(null);
        }
    };
    const handleStyleImageRemove = () => setFashionStyleImage(null);

    const handleCreativeStyleToggle = (id: number) => {
        setSelectedCreativeIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleGenerate = () => {
        generationAbortController.current = new AbortController();
        setIsGenerating(true);
        activeRequests.current = 0;
        setOutputs([]);

        const newQueueItems: QueueItem[] = [];
        if (mode === 'illustrate') {
            const output = {
                id: nextId.current++,
                sourceImageId: -1,
                promptId: -1,
                imageUrl: null,
                status: 'pending' as const,
                error: null,
            };
            setOutputs([output]);
            newQueueItems.push({ outputId: output.id });
        } else if (mode === 'hairstyle' || mode === 'lookbook') {
            const newOutputs: OutputItem[] = [];
            for (const image of uploadedImages) {
                const output = {
                    id: nextId.current++,
                    sourceImageId: image.id,
                    promptId: -1,
                    imageUrl: null,
                    status: 'pending' as const,
                    error: null,
                };
                newOutputs.push(output);
                newQueueItems.push({ outputId: output.id, sourceImageId: image.id, promptId: -1 });
            }
            setOutputs(newOutputs);
        } else {
            const promptsToUse = mode === 'vector' 
                ? [{ id: -1, title: 'Vector', text: '' }] 
                : CREATIVE_STYLE_PROMPTS.filter(p => selectedCreativeIds.includes(p.id));
    
            const newOutputs: OutputItem[] = [];
    
            for (const image of uploadedImages) {
                for (const prompt of promptsToUse) {
                    const output = {
                        id: nextId.current++,
                        sourceImageId: image.id,
                        promptId: prompt.id,
                        imageUrl: null,
                        status: 'pending' as const,
                        error: null,
                    };
                    newOutputs.push(output);
                    newQueueItems.push({ outputId: output.id, sourceImageId: image.id, promptId: prompt.id });
                }
            }
            setOutputs(newOutputs);
        }
        
        requestQueue.current = newQueueItems;

        for (let i = 0; i < API_CONCURRENCY_LIMIT; i++) {
            processQueue();
        }
    };

    const handleCancel = () => {
        if (generationAbortController.current) {
            generationAbortController.current.abort();
        }
        requestQueue.current = [];
        setIsGenerating(false);
    };

    const handleRegenerate = (id: number) => {
        const outputToRegen = outputs.find(o => o.id === id);
        if (!outputToRegen) return;

        if (!isGenerating) {
            generationAbortController.current = new AbortController();
            setIsGenerating(true);
            activeRequests.current = 0;
        }
        
        setOutputs(prev => prev.map(o => o.id === id ? { ...o, status: 'pending', imageUrl: null, error: null } : o));
        
        const queueItem: QueueItem = { outputId: outputToRegen.id };
        if (mode !== 'illustrate') {
            queueItem.sourceImageId = outputToRegen.sourceImageId;
            queueItem.promptId = outputToRegen.promptId;
        }

        requestQueue.current.push(queueItem);
        processQueue();
    };

    const handleDownloadAll = () => {
        outputs.forEach((output, index) => {
            if (output.status === 'complete' && output.imageUrl) {
                setTimeout(() => {
                    const a = document.createElement('a');
                    a.href = output.imageUrl!;
                    a.download = `everybanana_${output.id}.png`;
                    a.click();
                }, index * 200);
            }
        });
    };
    
    const isVectorReady = mode === 'vector' && vectorStyle !== '';
    const isMatrixReady = mode === 'matrix' && selectedCreativeIds.length > 0;
    const isIllustrateReady = mode === 'illustrate' && illustrationPrompt.trim() !== '' && selectedIllustrationStyle !== '';
    const isHairStyleReady = mode === 'hairstyle' && selectedHairStyle !== '';
    const isLookbookReady = mode === 'lookbook' && selectedFashionStyle !== '' && 
      (selectedFashionStyle !== 'direct_input' || fashionDirectInput.trim() !== '') &&
      (selectedFashionStyle !== 'upload_image' || fashionStyleImage !== null);
      
    const canGenerate = !isGenerating && (
        ((mode === 'vector' || mode === 'matrix') && uploadedImages.length > 0 && (isVectorReady || isMatrixReady)) ||
        isIllustrateReady ||
        (mode === 'hairstyle' && uploadedImages.length > 0 && isHairStyleReady) ||
        (mode === 'lookbook' && uploadedImages.length > 0 && isLookbookReady)
    );

    return (
        <div className="max-w-md mx-auto p-4 space-y-6">
            <Header theme={theme} onThemeToggle={handleThemeToggle} />
            <ModeSelector currentMode={mode} onModeChange={handleModeChange} />
            
            {mode === 'illustrate' ? (
                 <IllustrationSection
                    prompt={illustrationPrompt}
                    onPromptChange={setIllustrationPrompt}
                    style={selectedIllustrationStyle}
                    onStyleChange={setSelectedIllustrationStyle}
                 />
            ) : mode === 'lookbook' ? (
                <>
                    <UploadSection 
                        images={uploadedImages} 
                        onFilesAdd={handleFilesAdd} 
                        onImageRemove={handleImageRemove}
                        onClearAll={handleClearUploads}
                    />
                    <LookbookSection 
                        selectedStyle={selectedFashionStyle}
                        onStyleChange={setSelectedFashionStyle}
                        directInput={fashionDirectInput}
                        onDirectInputChange={setFashionDirectInput}
                        styleImage={fashionStyleImage}
                        onStyleImageUpload={handleStyleImageUpload}
                        onStyleImageRemove={handleStyleImageRemove}
                    />
                </>
            ) : mode === 'hairstyle' ? (
                <>
                    <UploadSection 
                        images={uploadedImages} 
                        onFilesAdd={handleFilesAdd} 
                        onImageRemove={handleImageRemove}
                        onClearAll={handleClearUploads}
                    />
                    <HairStyleSection
                        selectedStyle={selectedHairStyle}
                        onStyleChange={setSelectedHairStyle}
                    />
                </>
            ) : (
                <>
                    <UploadSection 
                        images={uploadedImages} 
                        onFilesAdd={handleFilesAdd} 
                        onImageRemove={handleImageRemove}
                        onClearAll={handleClearUploads}
                    />
                    <PromptSection
                        mode={mode}
                        vectorStyle={vectorStyle}
                        onVectorStyleChange={setVectorStyle}
                        creativePrompts={CREATIVE_STYLE_PROMPTS}
                        selectedCreativeIds={selectedCreativeIds}
                        onCreativeStyleToggle={handleCreativeStyleToggle}
                    />
                </>
            )}
            
            <ActionButtons
                isGenerating={isGenerating}
                outputs={outputs}
                onGenerate={handleGenerate}
                onCancel={handleCancel}
                canGenerate={canGenerate}
            />
            <OutputSection
                outputs={outputs}
                prompts={CREATIVE_STYLE_PROMPTS}
                mode={mode}
                isGenerating={isGenerating}
                onRegenerate={handleRegenerate}
                onDownloadAll={handleDownloadAll}
            />
            <Footer />
        </div>
    );
};

export default App;
