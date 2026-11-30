import React, { useState, useEffect } from 'react';
import { getTemplates, uploadTemplate, mediaUrl, API_ORIGIN, type Template } from '../services/api';

export const TemplatesManager: React.FC = () => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingPos, setUploadingPos] = useState<number | null>(null);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setTemplates(await getTemplates());
    } catch (err) {
      const error = err as Error;
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void Promise.resolve().then(fetchTemplates);
  }, []);

  const handleUpload = async (position: number, file: File) => {
    try {
      setUploadingPos(position);
      await uploadTemplate(position, file);
      await fetchTemplates();
    } catch (err) {
      const error = err as Error;
      alert(error.message);
    } finally {
      setUploadingPos(null);
    }
  };

  const positions = [1, 2, 3, 4, 5, 6, 7];

  return (
    <div style={{ padding: '1.5rem', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '0.5rem', border: '1px solid var(--color-border)' }}>
      <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem' }}>Gerenciador de Templates (Státics)</h2>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
        Aqui você pode substituir as 7 imagens fixas do modelo da apresentação. Elas ficam guardadas no armazenamento de mídia da API.
      </p>

      {error && <p className="text-red-400 mb-4">{error}</p>}
      
      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {positions.map(pos => {
            const temp = templates.find(t => t.position === pos);
            const fallbackUrl = `${API_ORIGIN}/template/static_${pos}.jpg`;

            return (
              <div key={pos} style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: '0.75rem', border: '1px solid var(--color-border)' }}>
                <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Slide {pos}</h3>
                
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', marginBottom: '1rem', borderRadius: '0.5rem', overflow: 'hidden', background: '#000' }}>
                  <img 
                    src={temp ? mediaUrl(temp.imageUrl) : fallbackUrl}
                    alt={`Template ${pos}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  {uploadingPos === pos && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span className="text-white">Enviando...</span>
                    </div>
                  )}
                </div>

                <div style={{ position: 'relative' }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleUpload(pos, e.target.files[0]);
                      }
                    }}
                    style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0, cursor: 'pointer', zIndex: 2 }}
                    disabled={uploadingPos === pos}
                  />
                  <button className="btn btn-primary" style={{ width: '100%', padding: '0.5rem' }} disabled={uploadingPos === pos}>
                    Substituir Imagem
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
