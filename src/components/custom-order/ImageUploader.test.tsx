// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ImageUploader } from './ImageUploader';
import { MAX_CUSTOM_ORDER_IMAGES, MAX_CUSTOM_ORDER_IMAGE_BYTES } from '../../../shared/customOrders';

const uploadReferenceImage = vi.fn();

vi.mock('../../lib/customOrdersApi', () => ({
  uploadReferenceImage: (...args: unknown[]) => uploadReferenceImage(...args),
}));

function makeFile(name: string, type: string, size = 1024): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function selectFiles(files: File[]) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files } });
}

beforeEach(() => {
  uploadReferenceImage.mockReset();
  // jsdom does not implement object URLs
  (URL as any).createObjectURL = vi.fn(() => 'blob:mock-preview');
  (URL as any).revokeObjectURL = vi.fn();
});

describe('ImageUploader — validation', () => {
  it('rejects an unsupported file type', async () => {
    render(<ImageUploader images={[]} onChange={vi.fn()} />);
    selectFiles([makeFile('notes.pdf', 'application/pdf')]);
    expect(await screen.findByText(/JPG, PNG or WEBP images only/i)).toBeInTheDocument();
    expect(uploadReferenceImage).not.toHaveBeenCalled();
  });

  it('rejects a file larger than 10 MB', async () => {
    render(<ImageUploader images={[]} onChange={vi.fn()} />);
    selectFiles([makeFile('huge.jpg', 'image/jpeg', MAX_CUSTOM_ORDER_IMAGE_BYTES + 1)]);
    expect(await screen.findByText(/10 MB or smaller/i)).toBeInTheDocument();
    expect(uploadReferenceImage).not.toHaveBeenCalled();
  });

  it('accepts a valid JPG and reports the uploaded reference', async () => {
    const ref = { url: '/api/custom-orders/uploads/a.jpg', name: 'a.jpg', size: 1024, type: 'image/jpeg' };
    uploadReferenceImage.mockResolvedValue(ref);
    const onChange = vi.fn();

    render(<ImageUploader images={[]} onChange={onChange} />);
    selectFiles([makeFile('a.jpg', 'image/jpeg')]);

    await waitFor(() => expect(uploadReferenceImage).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([ref]));
  });

  it('blocks files beyond the maximum image count', async () => {
    const existing = Array.from({ length: MAX_CUSTOM_ORDER_IMAGES }, (_, i) => ({
      url: `/api/x/${i}.jpg`,
      name: `${i}.jpg`,
      size: 1024,
      type: 'image/jpeg',
    }));
    render(<ImageUploader images={existing} onChange={vi.fn()} />);
    selectFiles([makeFile('extra.jpg', 'image/jpeg')]);
    expect(await screen.findByText(/up to 5 reference images/i)).toBeInTheDocument();
    expect(uploadReferenceImage).not.toHaveBeenCalled();
  });

  it('surfaces a failed upload', async () => {
    uploadReferenceImage.mockRejectedValue(new Error('Upload failed. Please try again.'));
    render(<ImageUploader images={[]} onChange={vi.fn()} />);
    selectFiles([makeFile('a.png', 'image/png')]);
    expect(await screen.findByText(/Upload failed/i)).toBeInTheDocument();
  });
});

describe('ImageUploader — previews', () => {
  it('renders supplied images and allows removing one', async () => {
    const images = [{ url: '/api/x/a.jpg', name: 'a.jpg', size: 10, type: 'image/jpeg' }];
    const onChange = vi.fn();
    render(<ImageUploader images={images} onChange={onChange} />);

    expect(screen.getByAltText('a.jpg')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Remove a.jpg'));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([]));
  });
});
