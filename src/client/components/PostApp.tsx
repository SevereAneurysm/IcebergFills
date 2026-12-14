import { usePostState } from '../hooks/usePostState';
import { IcebergScreen } from './IcebergScreen';
import { Welcome } from './Welcome';

type PostAppProps = {
  mode: 'inline' | 'expanded';
};

const Centered = ({ children }: { children: string }) => (
  <div className="grid h-full min-h-[200px] place-items-center bg-[#071a33] px-6 text-center text-[15px] text-[#b7d3ee]">
    <p>{children}</p>
  </div>
);

/** Decides what this post shows: the welcome screen or an iceberg. */
export const PostApp = ({ mode }: PostAppProps) => {
  const { state, reload, replaceIceberg } = usePostState();

  if (state.status === 'loading')
    return <Centered>Loading the iceberg…</Centered>;
  if (state.status === 'error') return <Centered>{state.message}</Centered>;

  const { data } = state;
  if (data.kind === 'hub')
    return <Welcome state={data} compact={mode === 'inline'} />;
  if (data.kind === 'missing') {
    return <Centered>This iceberg is no longer available.</Centered>;
  }
  return (
    <IcebergScreen
      state={data}
      mode={mode}
      onIceberg={replaceIceberg}
      reload={reload}
    />
  );
};
