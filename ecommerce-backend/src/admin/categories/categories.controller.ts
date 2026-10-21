import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';

@ApiTags('Admin - Categories')
@ApiBearerAuth()
@Controller('admin/categories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class CategoriesController {
  constructor(private prisma: PrismaService, private cloudinary: CloudinaryService) {}

  @Get()
  @ApiOperation({ summary: 'List all categories' })
  async getAll() {
    const categories = await this.prisma.category.findMany({ orderBy: { createdAt: 'desc' } });
    return categories.map(c => ({ ...c, id: c.id.toString() }));
  }

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Create new category' })
  async create(@Body() body: any, @UploadedFile() file?: any) {
    let imageUrl = body.imageUrl;
    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }
    const cat = await this.prisma.category.create({ 
      data: { name: body.name, slug: body.slug, imageUrl } 
    });
    return { ...cat, id: cat.id.toString() };
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Update category' })
  async update(@Param('id') id: string, @Body() body: any, @UploadedFile() file?: any) {
    let imageUrl = body.imageUrl;
    if (file) {
      const upload = await this.cloudinary.uploadImage(file);
      imageUrl = upload.secure_url;
    }
    
    const data: any = { name: body.name, slug: body.slug };
    if (imageUrl !== undefined) data.imageUrl = imageUrl;
    // Cleanup undefined fields
    Object.keys(data).forEach(key => data[key] === undefined && delete data[key]);

    const cat = await this.prisma.category.update({ where: { id: BigInt(id) }, data });
    return { ...cat, id: cat.id.toString() };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete category' })
  async remove(@Param('id') id: string) {
    await this.prisma.category.delete({ where: { id: BigInt(id) } });
    return { success: true };
  }
}
