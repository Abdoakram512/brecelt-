import type { ElementType, HTMLAttributes, Ref } from 'react';
import type { Txt } from '../content/types';

type Props = HTMLAttributes<HTMLElement> & {
  t: Txt;
  as?: ElementType;
  ref?: Ref<HTMLElement>;
};

/** Renders a copy entry from site.ts / team.ts; placeholders get a dashed outline in dev. */
export function T({ t, as: Tag = 'span', ...rest }: Props) {
  return (
    <Tag {...rest} data-placeholder={import.meta.env.DEV && t.placeholder ? 'true' : undefined}>
      {t.text}
    </Tag>
  );
}
