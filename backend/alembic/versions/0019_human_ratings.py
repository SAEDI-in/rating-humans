"""Player profile ratings and optional comments."""
from alembic import op
import sqlalchemy as sa

revision = '0019'
down_revision = '0018'


def upgrade():
    op.create_table('human_ratings',
        sa.Column('identity_id', sa.Uuid(), sa.ForeignKey('identities.id'), primary_key=True),
        sa.Column('player', sa.String(20), primary_key=True),
        sa.Column('score', sa.Integer(), nullable=False),
        sa.Column('comment', sa.String(500), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False))


def downgrade():
    op.drop_table('human_ratings')
