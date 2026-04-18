import { BadRequestException, Controller, Get, Param, Post, Body, Query, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ButterbaseService } from '../butterbase/butterbase.service';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';

const MAX_PDF_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;

// Minimal multer file shape — avoids requiring @types/multer as a dev dep
interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Controller('files')
export class FilesController {
  constructor(private readonly butterbaseService: ButterbaseService) {}

  /**
   * Returns a presigned Butterbase upload URL. The caller is responsible for
   * the subsequent PUT. Use POST /files/upload instead if you want the backend
   * to handle the PUT so the browser never touches the storage URL directly.
   */
  @Post('upload-url')
  async createUploadUrl(@Body() dto: CreateUploadUrlDto) {
    this.validateUploadRequest(dto);

    return this.butterbaseService.createUploadUrl({
      filename: dto.filename,
      contentType: dto.contentType,
      sizeBytes: dto.sizeBytes,
      public: dto.public,
    });
  }

  /**
   * Accepts a multipart file upload and proxies it into Butterbase storage
   * server-side. The browser never needs to touch the presigned storage URL.
   *
   * POST /files/upload?kind=sop_pdf
   * Content-Type: multipart/form-data; boundary=...
   * body field: "file"
   */
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_VIDEO_SIZE } }))
  async uploadFile(
    @UploadedFile() file: MulterFile,
    @Query('kind') kind: string,
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('No file received. Send a multipart/form-data request with a "file" field.');
    }
    if (kind !== 'sop_pdf' && kind !== 'worker_video') {
      throw new BadRequestException('Query param "kind" must be sop_pdf or worker_video');
    }

    this.validateUploadRequest({
      kind: kind as 'sop_pdf' | 'worker_video',
      filename: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
    } as CreateUploadUrlDto);

    const uploadTarget = await this.butterbaseService.createUploadUrl({
      filename: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
    });

    const storageResponse = await fetch(uploadTarget.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.mimetype },
      body: new Uint8Array(file.buffer),
    });

    if (!storageResponse.ok) {
      throw new BadRequestException(`Butterbase storage upload failed with HTTP ${storageResponse.status}`);
    }

    return { objectId: uploadTarget.objectId };
  }

  @Get(':objectId/download-url')
  async getDownloadUrl(@Param('objectId') objectId: string) {
    return this.butterbaseService.createDownloadUrl(objectId);
  }

  private validateUploadRequest(dto: CreateUploadUrlDto) {
    if (dto.kind === 'sop_pdf') {
      if (dto.contentType !== 'application/pdf') {
        throw new BadRequestException('SOP uploads must use content type application/pdf');
      }
      if (dto.sizeBytes > MAX_PDF_SIZE) {
        throw new BadRequestException('SOP PDFs must be 10 MB or smaller');
      }
      return;
    }

    if (dto.contentType !== 'video/mp4') {
      throw new BadRequestException('Worker videos must use content type video/mp4');
    }
    if (dto.sizeBytes > MAX_VIDEO_SIZE) {
      throw new BadRequestException('Worker videos must be 30 MB or smaller');
    }
  }
}
