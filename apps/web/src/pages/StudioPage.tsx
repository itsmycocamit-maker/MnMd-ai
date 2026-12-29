import { ModulePlaceholder } from '../components/ModulePlaceholder';

export function StudioPage() {
  return (
    <ModulePlaceholder
      moduleCode="Module D"
      title="AI Influencer Studio"
      phase="Planned (Video Deferred)"
      description="Create compliant virtual influencer personas with locked identity guides, usage licensing terms, EN/Hinglish scripts, storyboards, and static creative concepts."
      dataBoundary="Virtual personas belong strictly to their owning brand workspace (virtual_personas.brand_id) and require explicit AI disclosure text before publishing."
      provenanceDefaults={['demo', 'self_reported']}
      capabilities={[
        {
          title: 'Persona identity & consistency',
          detail: 'Database table virtual_personas stores identity guides and active status.',
          status: 'Schema Ready',
        },
        {
          title: 'Licensing & mandatory AI disclosure',
          detail: 'Every persona carries non-nullable licensing_terms and ai_disclosure_text.',
          status: 'Schema Ready',
        },
        {
          title: 'Scripts, storyboards & static concepts',
          detail: 'Zero paid video generation during the foundation and early MVP phases.',
          status: 'Planned',
        },
      ]}
      safetyNote="Budget guard active: paid AI video generation is explicitly deferred to protect the founder's budget."
    />
  );
}
