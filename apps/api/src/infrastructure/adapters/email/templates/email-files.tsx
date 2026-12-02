import { EMAIL_COLOUR } from '../email-palette';
import type { EmailFilesParts } from '../email-parts';
import { LAYOUT_TABLE, TEXT_STACK } from './email-styles';

/**
 * A request's files (task 237): a title, then one row a file — the list's bordered rows, each a link where the file
 * may be opened and plain words where it may not, as the plain part writes the address beneath the words.
 */
export function EmailFiles(props: { readonly files: EmailFilesParts }) {
  const cell = {
    fontFamily: TEXT_STACK,
    fontSize: 15,
    lineHeight: '22px',
    color: EMAIL_COLOUR.heading,
  } as const;
  return (
    <>
      <p style={{ ...cell, margin: '0 0 8px', fontWeight: 600 }}>{props.files.title}</p>
      <table
        {...LAYOUT_TABLE}
        style={{
          margin: '0 0 20px',
          border: `1px solid ${EMAIL_COLOUR.border}`,
          borderRadius: 6,
          borderCollapse: 'separate',
        }}
      >
        <tbody>
          {props.files.rows.map((row, index) => (
            // A file's words name it, and two files of one name are two rows, so the position keys them.
            <tr key={index}>
              <td
                style={{
                  ...cell,
                  padding: '12px 16px',
                  borderTop: index === 0 ? 'none' : `1px solid ${EMAIL_COLOUR.border}`,
                }}
              >
                {row.link === undefined ? (
                  row.text
                ) : (
                  <a href={row.link} style={{ color: EMAIL_COLOUR.link, textDecoration: 'underline' }}>
                    {row.text}
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
